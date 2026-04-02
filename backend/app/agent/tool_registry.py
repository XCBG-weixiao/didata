from sqlmodel import Session

from app.agent.schemas import ToolResult
from app.agent.tools.chart_spec import ChartSpecTool
from app.agent.tools.csv_preview import CsvPreviewTool
from app.agent.tools.dataframe_summary import DataframeSummaryTool
from app.agent.tools.file_store import FileStoreTool
from app.agent.tools.python_exec import PythonExecTool
from app.agent.tools.session_note import SessionNoteTool
from app.agent.tracer import AgentTracer
from app.models import Conversation


class ToolRegistry:
    def __init__(self, session: Session, conversation: Conversation) -> None:
        self.tools = {
            "csv_preview_tool": CsvPreviewTool(),
            "dataframe_summary_tool": DataframeSummaryTool(),
            "python_exec_tool": PythonExecTool(),
            "chart_spec_tool": ChartSpecTool(),
            "file_store_tool": FileStoreTool(),
            "session_note_tool": SessionNoteTool(session, conversation),
        }

    def list_tools(self) -> list[str]:
        return list(self.tools.keys())

    async def run_tool(
        self,
        tool_name: str,
        tracer: AgentTracer,
        step_index: int,
        payload: dict[str, object],
    ) -> ToolResult:
        tool = self.tools[tool_name]
        await tracer.record(
            "selected_tool",
            step_index,
            f"选择工具：{tool_name}",
            tool.description,
            {"tool_name": tool_name},
        )
        await tracer.record(
            "tool_input",
            step_index,
            f"{tool_name} 输入",
            "已准备本次工具调用参数。",
            {"tool_name": tool_name, "input": payload},
        )
        result = await tool.run(payload)
        await tracer.record(
            "tool_output",
            step_index,
            f"{tool_name} 输出",
            result.summary,
            {
                "tool_name": tool_name,
                "success": result.success,
                "data": result.data,
                "error": result.error,
            },
        )
        return result
