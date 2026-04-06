import asyncio
import json
from asyncio import Queue
from typing import Any

from sqlmodel import Session

from app.agent.context_manager import ContextManager
from app.agent.llm import LLMError, OpenAICompatibleLLMClient
from app.agent.prompts.analysis_prompts import build_code_generation_messages, build_report_messages
from app.agent.schemas import AnalysisBundle, AnalysisPlan, ExecutionPlanStep, SkillMatch
from app.agent.skill_loader import SkillLoader
from app.agent.tool_registry import ToolRegistry
from app.agent.tracer import AgentTracer
from app.models import Conversation, Message, User
from app.schemas.artifact import ArtifactRead
from app.schemas.settings import RuntimeLLMSettings
from app.services.artifact_service import ArtifactService
from app.services.conversation_service import ConversationService
from app.utils.serialization import to_jsonable


class DataAnalysisAgent:
    def __init__(self, session: Session, user: User, conversation: Conversation, runtime_config: RuntimeLLMSettings) -> None:
        self.session = session
        self.user = user
        self.conversation = conversation
        self.runtime_config = runtime_config
        self.skill_loader = SkillLoader()
        self.context_manager = ContextManager(session, self.skill_loader)
        self.tool_registry = ToolRegistry(session, conversation)
        self.llm_client = OpenAICompatibleLLMClient(runtime_config)

    async def run(
        self,
        user_message: Message,
        assistant_message: Message,
        attachment_ids: list[str] | None,
        event_queue: Queue,
    ) -> None:
        tracer = AgentTracer(self.session, self.conversation.id, assistant_message.id, event_queue)
        context = self.context_manager.build(self.conversation, user_message, attachment_ids)

        selected_skills: list[SkillMatch] = []
        preview_result = None
        summary_result = None
        code_bundle: AnalysisBundle | None = None
        exec_result = None
        chart_result = None

        try:
            await tracer.record(
                "step_started",
                1,
                "理解分析目标",
                "开始解析用户问题、会话上下文和可用数据源。",
                {"conversation_id": self.conversation.id},
            )
            skill_hints = [context.csv_file_name] if context.csv_file_name else None
            selected_skills = self.skill_loader.match(context.user_prompt, dataset_columns=skill_hints)
            selected_skills = self._ensure_baseline_skills(selected_skills, has_dataset=bool(context.csv_file_path))
            if not selected_skills:
                fallback_skills = [self.skill_loader.get(slug) for slug in ["python-analysis", "insight-reporting"]]
                selected_skills = [
                    SkillMatch(skill=item, score=1.0, reason="默认分析能力")
                    for item in fallback_skills
                    if item is not None
                ]

            for match in selected_skills:
                await tracer.record(
                    "selected_skill",
                    1,
                    f"调用技能：{match.skill.slug}",
                    match.skill.summary,
                    {
                        "skill_name": match.skill.slug,
                        "skill_summary": match.skill.summary,
                        "reason": match.reason,
                    },
                )

            plan = self._build_plan(context.user_prompt, selected_skills, has_dataset=bool(context.csv_file_path))
            await tracer.record(
                "thought_summary",
                1,
                "分析计划已建立",
                "已根据用户目标构建可执行的多步分析路径。",
                plan.model_dump(),
            )

            if context.csv_file_path:
                await tracer.record(
                    "step_started",
                    2,
                    "检查上传数据",
                    "读取 CSV 预览并识别字段结构，为后续分析生成上下文。",
                    {"csv_file_name": context.csv_file_name},
                )
                preview_result = await self.tool_registry.run_tool(
                    "csv_preview_tool",
                    tracer,
                    2,
                    {"file_path": context.csv_file_path, "rows": 8},
                )
                summary_result = await self.tool_registry.run_tool(
                    "dataframe_summary_tool",
                    tracer,
                    2,
                    {"file_path": context.csv_file_path},
                )

            await tracer.record(
                "step_started",
                3,
                "生成分析代码与方案",
                "结合技能、数据摘要和用户目标，准备可执行代码和补充 SQL。",
                {},
            )
            code_bundle = await self._generate_analysis_bundle(
                context.user_prompt,
                summary_result.data if summary_result else None,
                preview_result.data.get("preview_rows") if preview_result else None,
                selected_skills,
            )

            if code_bundle.python_code:
                await self._store_text_artifact(
                    tracer,
                    assistant_message.id,
                    "code",
                    "Python 分析代码",
                    "text/x-python",
                    code_bundle.python_code,
                    "analysis.py",
                    step_index=3,
                )
            if code_bundle.sql_query:
                await self._store_text_artifact(
                    tracer,
                    assistant_message.id,
                    "sql",
                    "SQL 草案",
                    "text/plain",
                    code_bundle.sql_query,
                    "analysis.sql",
                    step_index=3,
                )

            if context.csv_file_path and code_bundle.python_code:
                await tracer.record(
                    "step_started",
                    4,
                    "执行工具与生成图表",
                    "运行受限 Python 环境，并根据结果构建表格与图表产物。",
                    {},
                )
                exec_result = await self.tool_registry.run_tool(
                    "python_exec_tool",
                    tracer,
                    4,
                    {"file_path": context.csv_file_path, "code": code_bundle.python_code, "max_rows": 120},
                )

                if not exec_result.success:
                    fallback_bundle = self._build_fallback_bundle(context.user_prompt, summary_result.data if summary_result else None)
                    exec_result = await self.tool_registry.run_tool(
                        "python_exec_tool",
                        tracer,
                        4,
                        {"file_path": context.csv_file_path, "code": fallback_bundle.python_code, "max_rows": 120},
                    )
                    if exec_result.success:
                        code_bundle = fallback_bundle
                        await tracer.record(
                            "thought_summary",
                            4,
                            "已切换稳健回退模板",
                            "模型代码执行失败后，系统自动切换到稳健模板分析逻辑。",
                            {},
                        )

                if exec_result.success:
                    table_artifact = ArtifactService.create_artifact(
                        self.session,
                        self.conversation.id,
                        assistant_message.id,
                        "table_json",
                        "分析结果表",
                        mime_type="application/json",
                        content_json={
                            "columns": exec_result.data.get("columns"),
                            "rows": exec_result.data.get("table_rows"),
                        },
                    )
                    await tracer.emit("artifact", ArtifactRead.from_model(table_artifact).model_dump())
                    await tracer.record(
                        "artifact_generated",
                        4,
                        "生成表格产物",
                        "分析结果表格已写入工作台。",
                        {"artifact_id": table_artifact.id, "artifact_type": "table_json"},
                    )

                    chart_result = await self.tool_registry.run_tool(
                        "chart_spec_tool",
                        tracer,
                        4,
                        {
                            "table_rows": exec_result.data.get("table_rows"),
                            "columns": exec_result.data.get("columns"),
                            "chart_hint": exec_result.data.get("chart_hint"),
                            "user_goal": context.user_prompt,
                        },
                    )

                    if chart_result.success:
                        chart_artifact = ArtifactService.create_artifact(
                            self.session,
                            self.conversation.id,
                            assistant_message.id,
                            "chart_spec",
                            "图表配置",
                            mime_type="application/json",
                            content_json=chart_result.data.get("chart_spec"),
                        )
                        await tracer.emit("artifact", ArtifactRead.from_model(chart_artifact).model_dump())
                        await tracer.record(
                            "artifact_generated",
                            4,
                            "生成图表产物",
                            "图表配置已同步到 Charts 面板。",
                            {"artifact_id": chart_artifact.id, "artifact_type": "chart_spec"},
                        )

            await self.tool_registry.run_tool(
                "session_note_tool",
                tracer,
                4,
                {
                    "title": "本轮分析上下文",
                    "content": f"问题：{context.user_prompt}",
                    "metadata": {
                        "csv_file_name": context.csv_file_name,
                        "skills": [item.skill.slug for item in selected_skills],
                    },
                },
            )

            await tracer.record(
                "step_started",
                5,
                "汇总结论并生成答复",
                "整理执行结果，生成面向业务用户可读的报告。",
                {},
            )
            final_answer = await self._build_final_answer(
                tracer,
                assistant_message.id,
                context.user_prompt,
                summary_result.data if summary_result else None,
                code_bundle,
                exec_result.data if exec_result and exec_result.success else None,
                chart_result.data if chart_result and chart_result.success else None,
                selected_skills,
            )

            ConversationService.update_message(self.session, assistant_message, final_answer, "completed")
            ConversationService.touch_conversation(self.session, self.conversation)
            await tracer.record(
                "final_answer",
                5,
                "最终答复已完成",
                "报告、结论和工作台产物均已生成。",
                {"message_id": assistant_message.id},
            )
            await tracer.emit(
                "completed",
                {
                    "message_id": assistant_message.id,
                    "content": final_answer,
                },
            )
        except asyncio.CancelledError:
            ConversationService.update_message(
                self.session,
                assistant_message,
                assistant_message.content,
                "cancelled",
            )
            ConversationService.touch_conversation(self.session, self.conversation)
            raise
        except Exception as exc:
            ConversationService.update_message(self.session, assistant_message, f"分析流程失败：{exc}", "error")
            await tracer.emit(
                "error",
                {
                    "message_id": assistant_message.id,
                    "detail": str(exc),
                },
            )
        finally:
            await event_queue.put({"event": "done", "data": {"message_id": assistant_message.id}})

    def _build_plan(self, user_prompt: str, skills: list[SkillMatch], has_dataset: bool) -> AnalysisPlan:
        steps = [
            ExecutionPlanStep(
                step_index=1,
                title="解析需求",
                summary="识别用户问题、目标指标和交付内容。",
                tools=[],
                skills=[match.skill.slug for match in skills],
            ),
        ]
        if has_dataset:
            steps.append(
                ExecutionPlanStep(
                    step_index=2,
                    title="理解数据结构",
                    summary="读取 CSV、识别字段类型、锁定可用于趋势分析的列。",
                    tools=["csv_preview_tool", "dataframe_summary_tool"],
                    skills=["data-cleaning"],
                )
            )
            steps.append(
                ExecutionPlanStep(
                    step_index=3,
                    title="生成分析逻辑",
                    summary="产出 Python 分析代码、SQL 草案和图表目标。",
                    tools=[],
                    skills=["python-analysis", "sql-generation", "chart-visualization"],
                )
            )
            steps.append(
                ExecutionPlanStep(
                    step_index=4,
                    title="执行并产出图表",
                    summary="运行受限代码并生成表格、图表配置。",
                    tools=["python_exec_tool", "chart_spec_tool", "file_store_tool"],
                    skills=["chart-visualization"],
                )
            )
        steps.append(
            ExecutionPlanStep(
                step_index=5,
                title="整理洞察",
                summary="将执行结果转换成面向业务用户的结论和建议。",
                tools=["session_note_tool"],
                skills=["insight-reporting"],
            )
        )
        return AnalysisPlan(
            objective=user_prompt,
            steps=steps,
            selected_skills=[item.skill.slug for item in skills],
        )

    async def _generate_analysis_bundle(
        self,
        user_prompt: str,
        dataset_summary: dict[str, Any] | None,
        preview_rows: list[dict[str, Any]] | None,
        skills: list[SkillMatch],
    ) -> AnalysisBundle:
        selected_skill_views = [
            {"name": match.skill.slug, "summary": match.skill.summary}
            for match in skills
        ]

        if self.llm_client.is_configured():
            try:
                payload = await self.llm_client.complete_json(
                    build_code_generation_messages(user_prompt, dataset_summary, preview_rows, selected_skill_views),
                    temperature=0.1,
                    max_tokens=1400,
                )
                return AnalysisBundle(
                    reasoning_summary=str(payload.get("reasoning_summary", "已根据问题生成分析方案。")),
                    python_code=payload.get("python_code"),
                    sql_query=payload.get("sql_query"),
                    chart_goal=payload.get("chart_goal"),
                    report_outline=payload.get("report_outline") or [],
                )
            except Exception:
                pass

        return self._build_fallback_bundle(user_prompt, dataset_summary)

    def _build_fallback_bundle(self, user_prompt: str, dataset_summary: dict[str, Any] | None) -> AnalysisBundle:
        columns = dataset_summary.get("columns", []) if dataset_summary else []
        numeric_columns = [
            item["name"]
            for item in columns
            if any(token in item["dtype"] for token in ["int", "float"])
        ]
        date_candidates = dataset_summary.get("date_candidates", []) if dataset_summary else []
        time_column = self._pick_time_column(date_candidates, columns)
        metric_column = self._pick_metric_column(numeric_columns)

        if time_column and metric_column:
            python_code = f"""df = df.copy()
df['{time_column}'] = pd.to_datetime(df['{time_column}'], errors='coerce')
df = df.dropna(subset=['{time_column}'])
df['period'] = df['{time_column}'].dt.to_period('M').dt.to_timestamp()
result_df = df.groupby('period', as_index=False)['{metric_column}'].sum().sort_values('period')
analysis_summary = f'已按月份汇总 {metric_column}，共得到 {{len(result_df)}} 个时间点。'
chart_hint = {{
    'x': 'period',
    'y': '{metric_column}',
    'kind': 'line',
    'title': '销售趋势总览'
}}
"""
            sql_query = (
                f"SELECT strftime('%Y-%m', {time_column}) AS period, "
                f"SUM({metric_column}) AS total_{metric_column} "
                "FROM sales_data GROUP BY 1 ORDER BY 1;"
            )
            return AnalysisBundle(
                reasoning_summary="使用时间字段和核心数值字段生成趋势分析模板。",
                python_code=python_code,
                sql_query=sql_query,
                chart_goal="按时间观察关键指标趋势",
                report_outline=["结论摘要", "趋势变化", "经营建议"],
            )

        fallback_metric = metric_column or (numeric_columns[0] if numeric_columns else None)
        if fallback_metric:
            python_code = f"""df = df.copy()
result_df = (
    df['{fallback_metric}']
    .describe()
    .reset_index()
    .rename(columns={{'index': 'metric', '{fallback_metric}': 'value'}})
)
analysis_summary = '已生成核心指标描述统计。'
chart_hint = {{
    'x': 'metric',
    'y': 'value',
    'kind': 'bar',
    'title': '核心指标描述统计'
}}
"""
        else:
            python_code = """df = df.copy()
result_df = df.head(20)
analysis_summary = '未识别到明确数值列，先返回样例预览。'
chart_hint = {'x': df.columns[0], 'y': df.columns[-1], 'kind': 'bar', 'title': '数据预览'}
"""

        return AnalysisBundle(
            reasoning_summary="未获得稳定的模型代码结果，已使用稳健模板完成基础分析。",
            python_code=python_code,
            sql_query=None,
            chart_goal="基础数据概览",
            report_outline=["现状概览", "异常点", "建议动作"],
        )

    async def _build_final_answer(
        self,
        tracer: AgentTracer,
        message_id: str,
        user_prompt: str,
        dataset_summary: dict[str, Any] | None,
        code_bundle: AnalysisBundle | None,
        execution_data: dict[str, Any] | None,
        chart_data: dict[str, Any] | None,
        skills: list[SkillMatch],
    ) -> str:
        selected_skill_views = [
            {"name": match.skill.slug, "summary": match.skill.summary}
            for match in skills
        ]
        execution_summary = {
            "reasoning_summary": code_bundle.reasoning_summary if code_bundle else None,
            "table_preview": (execution_data or {}).get("table_rows", [])[:8] if execution_data else [],
            "chart_summary": chart_data,
        }

        if self.llm_client.is_configured():
            try:
                report_messages = build_report_messages(
                    user_prompt,
                    dataset_summary,
                    execution_summary,
                    selected_skill_views,
                )
                if self.runtime_config.stream_enabled:
                    chunks: list[str] = []
                    async for chunk in self.llm_client.stream_complete(report_messages, temperature=0.2, max_tokens=1200):
                        chunks.append(chunk)
                        await tracer.emit(
                            "message_delta",
                            {
                                "message_id": message_id,
                                "delta": chunk,
                                "content": "".join(chunks),
                            },
                        )
                    final_answer = "".join(chunks).strip()
                else:
                    final_answer = (await self.llm_client.complete(report_messages, temperature=0.2, max_tokens=1200)).strip()
                    await tracer.emit(
                        "message_delta",
                        {
                            "message_id": message_id,
                            "delta": final_answer,
                            "content": final_answer,
                        },
                    )
            except LLMError:
                final_answer = self._fallback_report(user_prompt, dataset_summary, execution_data)
                await tracer.emit(
                    "message_delta",
                    {"message_id": message_id, "delta": final_answer, "content": final_answer},
                )
        else:
            final_answer = self._fallback_report(user_prompt, dataset_summary, execution_data)
            await tracer.emit(
                "message_delta",
                {"message_id": message_id, "delta": final_answer, "content": final_answer},
            )

        if not final_answer.strip():
            final_answer = self._fallback_report(user_prompt, dataset_summary, execution_data)
            await tracer.emit(
                "message_delta",
                {"message_id": message_id, "delta": final_answer, "content": final_answer},
            )

        report_artifact = ArtifactService.create_artifact(
            self.session,
            self.conversation.id,
            message_id,
            "report_markdown",
            "分析报告",
            mime_type="text/markdown",
            content_text=final_answer,
        )
        await tracer.emit("artifact", ArtifactRead.from_model(report_artifact).model_dump())
        await tracer.record(
            "artifact_generated",
            5,
            "生成报告产物",
            "最终报告已同步到 Report 面板。",
            {"artifact_id": report_artifact.id, "artifact_type": "report_markdown"},
        )
        return final_answer

    async def _store_text_artifact(
        self,
        tracer: AgentTracer,
        message_id: str,
        artifact_type: str,
        title: str,
        mime_type: str,
        content: str,
        file_name: str,
        *,
        step_index: int,
    ) -> None:
        file_result = await self.tool_registry.run_tool(
            "file_store_tool",
            tracer,
            step_index,
            {
                "conversation_id": self.conversation.id,
                "message_id": message_id,
                "file_name": file_name,
                "content": content,
            },
        )
        artifact = ArtifactService.create_artifact(
            self.session,
            self.conversation.id,
            message_id,
            artifact_type,
            title,
            mime_type=mime_type,
            content_text=content,
            file_path=file_result.data.get("file_path"),
        )
        await tracer.emit("artifact", ArtifactRead.from_model(artifact).model_dump())
        await tracer.record(
            "artifact_generated",
            step_index,
            f"生成 {title}",
            f"{title} 已写入工作台。",
            {"artifact_id": artifact.id, "artifact_type": artifact_type},
        )

    @staticmethod
    def _pick_time_column(date_candidates: list[str], columns: list[dict[str, Any]]) -> str | None:
        if date_candidates:
            return date_candidates[0]
        for column in columns:
            name = column["name"].lower()
            if any(token in name for token in ["date", "time", "day", "month", "日期", "时间"]):
                return column["name"]
        return None

    @staticmethod
    def _pick_metric_column(numeric_columns: list[str]) -> str | None:
        priority_tokens = ["sales", "revenue", "amount", "gmv", "price", "value", "销售额", "销售", "收入"]
        for token in priority_tokens:
            for column in numeric_columns:
                if token in column.lower():
                    return column
        return numeric_columns[0] if numeric_columns else None

    def _fallback_report(
        self,
        user_prompt: str,
        dataset_summary: dict[str, Any] | None,
        execution_data: dict[str, Any] | None,
    ) -> str:
        rows = (execution_data or {}).get("table_rows", [])[:5]
        row_count = dataset_summary.get("row_count") if dataset_summary else "未知"
        column_count = dataset_summary.get("column_count") if dataset_summary else "未知"
        table_preview = json.dumps(to_jsonable(rows), ensure_ascii=False, indent=2)
        return (
            f"## 核心结论\n"
            f"- 已围绕“{user_prompt}”完成一轮自动分析。\n"
            f"- 当前数据集规模约为 {row_count} 行、{column_count} 列。\n\n"
            f"## 关键发现\n"
            f"- 系统已经完成字段概览、代码生成和结果表整理。\n"
            f"- 建议优先关注时间趋势变化、峰值阶段和异常波动点。\n\n"
            f"## 结果预览\n"
            f"```json\n{table_preview}\n```\n\n"
            f"## 下一步建议\n"
            f"- 如需更细分分析，可继续追问区域、品类、客户分群或异常订单。\n"
            f"- 如果你已配置真实模型 API，本页面会优先使用该模型生成更丰富的业务报告。"
        )

    def _ensure_baseline_skills(self, matches: list[SkillMatch], has_dataset: bool) -> list[SkillMatch]:
        selected = {item.skill.slug for item in matches}
        baseline_slugs = ["insight-reporting"]
        if has_dataset:
            baseline_slugs = [
                "data-cleaning",
                "python-analysis",
                "chart-visualization",
                "sql-generation",
                "insight-reporting",
            ]

        for slug in baseline_slugs:
            if slug in selected:
                continue
            skill = self.skill_loader.get(slug)
            if skill is not None:
                matches.append(SkillMatch(skill=skill, score=1.0, reason="内置数据分析基线能力"))
        return matches
