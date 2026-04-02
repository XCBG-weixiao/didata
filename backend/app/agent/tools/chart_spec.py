from app.agent.schemas import ToolResult
from app.agent.tools.base import BaseTool


class ChartSpecTool(BaseTool):
    name = "chart_spec_tool"
    description = "根据表格结果生成 ECharts 图表配置。"

    async def run(self, payload: dict[str, object]) -> ToolResult:
        rows = payload.get("table_rows") or []
        columns = payload.get("columns") or []
        chart_hint = payload.get("chart_hint") or {}
        user_goal = str(payload.get("user_goal", "数据分析图表"))

        if not rows or not columns:
            return ToolResult(tool_name=self.name, success=False, summary="缺少可用于绘图的表格结果。")

        x_field = chart_hint.get("x") or columns[0]
        y_field = chart_hint.get("y")
        if not y_field:
            for column in columns[1:]:
                if isinstance(rows[0].get(column), (int, float)):
                    y_field = column
                    break
        y_field = y_field or columns[-1]

        chart_kind = chart_hint.get("kind") or ("line" if "趋势" in user_goal else "bar")
        x_data = [row.get(x_field) for row in rows]
        y_data = [row.get(y_field) for row in rows]

        option = {
            "backgroundColor": "transparent",
            "tooltip": {"trigger": "axis"},
            "grid": {"left": 24, "right": 18, "top": 56, "bottom": 24, "containLabel": True},
            "xAxis": {
                "type": "category",
                "data": x_data,
                "axisLine": {"lineStyle": {"color": "rgba(148,163,184,0.24)"}},
                "axisLabel": {"color": "#cbd5e1"},
            },
            "yAxis": {
                "type": "value",
                "axisLine": {"show": False},
                "splitLine": {"lineStyle": {"color": "rgba(148,163,184,0.12)"}},
                "axisLabel": {"color": "#94a3b8"},
            },
            "series": [
                {
                    "type": chart_kind,
                    "smooth": chart_kind == "line",
                    "name": y_field,
                    "data": y_data,
                    "lineStyle": {"width": 3, "color": "#38bdf8"},
                    "itemStyle": {"color": "#22d3ee"},
                    "areaStyle": {"color": "rgba(34,211,238,0.14)"} if chart_kind == "line" else None,
                    "barMaxWidth": 32,
                }
            ],
            "title": {
                "text": chart_hint.get("title") or user_goal,
                "left": "center",
                "textStyle": {"color": "#f8fafc", "fontWeight": 600, "fontSize": 14},
            },
        }

        return ToolResult(
            tool_name=self.name,
            success=True,
            summary=f"已生成 {chart_kind} 图配置，横轴字段为 {x_field}，纵轴字段为 {y_field}。",
            data={"chart_spec": option, "chart_kind": chart_kind, "x_field": x_field, "y_field": y_field},
        )
