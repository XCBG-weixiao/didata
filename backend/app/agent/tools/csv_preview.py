import pandas as pd

from app.agent.schemas import ToolResult
from app.agent.tools.base import BaseTool
from app.utils.tabular import read_tabular_file
from app.utils.serialization import to_jsonable


class CsvPreviewTool(BaseTool):
    name = "csv_preview_tool"
    description = "读取 CSV 文件并返回前 N 行预览。"

    async def run(self, payload: dict[str, object]) -> ToolResult:
        file_path = str(payload["file_path"])
        rows = int(payload.get("rows", 8))
        df = read_tabular_file(file_path)
        preview = to_jsonable(df.head(rows).to_dict(orient="records"))
        return ToolResult(
            tool_name=self.name,
            success=True,
            summary=f"已读取 {min(len(df), rows)} 行预览，数据集共 {len(df)} 行。",
            data={"columns": list(df.columns), "preview_rows": preview, "row_count": len(df)},
        )
