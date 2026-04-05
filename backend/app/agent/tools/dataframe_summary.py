import pandas as pd
from app.agent.schemas import ToolResult
from app.agent.tools.base import BaseTool
from app.utils.tabular import read_tabular_file
from app.utils.serialization import to_jsonable


class DataframeSummaryTool(BaseTool):
    name = "dataframe_summary_tool"
    description = "分析数据表字段类型、缺失值和数值统计。"

    async def run(self, payload: dict[str, object]) -> ToolResult:
        file_path = str(payload["file_path"])
        df = read_tabular_file(file_path)

        column_profiles: list[dict[str, object]] = []
        date_candidates: list[str] = []

        for column in df.columns:
            series = df[column]
            profile = {
                "name": column,
                "dtype": str(series.dtype),
                "missing": int(series.isna().sum()),
                "missing_rate": round(float(series.isna().mean()), 4) if len(series) else 0.0,
                "unique": int(series.nunique(dropna=True)),
                "sample_values": to_jsonable(series.dropna().head(3).tolist()),
            }
            column_profiles.append(profile)

            normalized = str(column).lower()
            if any(token in normalized for token in ["date", "time", "day", "month", "日期", "时间"]):
                date_candidates.append(column)

        numeric_df = df.select_dtypes(include="number")
        numeric_summary = to_jsonable(numeric_df.describe().fillna(0).to_dict()) if not numeric_df.empty else {}

        return ToolResult(
            tool_name=self.name,
            success=True,
            summary=f"完成字段概览，共 {len(df.columns)} 个字段，识别出 {len(date_candidates)} 个时间候选列。",
            data={
                "row_count": int(len(df)),
                "column_count": int(len(df.columns)),
                "columns": column_profiles,
                "date_candidates": date_candidates,
                "numeric_summary": numeric_summary,
            },
        )
