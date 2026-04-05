import ast
import io
from contextlib import redirect_stdout
from typing import Any

import matplotlib
import numpy as np
import pandas as pd

from app.agent.schemas import ToolResult
from app.agent.tools.base import BaseTool
from app.utils.tabular import read_tabular_file
from app.utils.serialization import to_jsonable

matplotlib.use("Agg")

ALLOWED_IMPORTS = {"pandas", "numpy", "matplotlib", "matplotlib.pyplot"}
FORBIDDEN_NAMES = {"open", "eval", "exec", "compile", "input", "__import__", "globals", "locals"}
FORBIDDEN_ROOTS = {"os", "sys", "subprocess", "pathlib", "shutil", "socket"}


class SecurityVisitor(ast.NodeVisitor):
    def visit_Import(self, node: ast.Import) -> Any:
        for alias in node.names:
            if alias.name not in ALLOWED_IMPORTS:
                raise ValueError(f"不允许导入模块：{alias.name}")
        self.generic_visit(node)

    def visit_ImportFrom(self, node: ast.ImportFrom) -> Any:
        module_name = node.module or ""
        if module_name not in ALLOWED_IMPORTS:
            raise ValueError(f"不允许导入模块：{module_name}")
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call) -> Any:
        if isinstance(node.func, ast.Name) and node.func.id in FORBIDDEN_NAMES:
            raise ValueError(f"不允许调用函数：{node.func.id}")
        if isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name):
            if node.func.value.id in FORBIDDEN_ROOTS:
                raise ValueError(f"不允许访问危险模块：{node.func.value.id}")
        self.generic_visit(node)

    def visit_Attribute(self, node: ast.Attribute) -> Any:
        if isinstance(node.value, ast.Name) and node.value.id in FORBIDDEN_ROOTS:
            raise ValueError(f"不允许访问危险模块：{node.value.id}")
        self.generic_visit(node)


class PythonExecTool(BaseTool):
    name = "python_exec_tool"
    description = "在受限环境中执行 pandas 分析代码并返回表格结果。"

    async def run(self, payload: dict[str, object]) -> ToolResult:
        file_path = str(payload["file_path"])
        code = str(payload["code"])
        max_rows = int(payload.get("max_rows", 200))

        try:
            tree = ast.parse(code)
            SecurityVisitor().visit(tree)
        except Exception as exc:
            return ToolResult(tool_name=self.name, success=False, summary="代码安全校验未通过。", error=str(exc))

        df = read_tabular_file(file_path)
        output_buffer = io.StringIO()
        def restricted_import(name: str, globals=None, locals=None, fromlist=(), level=0):
            if name not in ALLOWED_IMPORTS:
                raise ImportError(f"不允许导入模块：{name}")
            return __import__(name, globals, locals, fromlist, level)

        safe_globals = {
            "__builtins__": {
                "len": len,
                "min": min,
                "max": max,
                "sum": sum,
                "range": range,
                "abs": abs,
                "round": round,
                "sorted": sorted,
                "__import__": restricted_import,
            },
            "pd": pd,
            "np": np,
        }
        safe_locals: dict[str, Any] = {"df": df.copy()}

        try:
            with redirect_stdout(output_buffer):
                exec(compile(tree, filename="<python_exec_tool>", mode="exec"), safe_globals, safe_locals)
        except Exception as exc:
            return ToolResult(tool_name=self.name, success=False, summary="分析代码执行失败。", error=str(exc))

        result_df = safe_locals.get("result_df")
        if result_df is None:
            result_df = safe_locals.get("df")
        if not isinstance(result_df, pd.DataFrame):
            try:
                result_df = pd.DataFrame(result_df)
            except Exception as exc:
                return ToolResult(tool_name=self.name, success=False, summary="结果变量 result_df 不可转换为表格。", error=str(exc))

        result_df = result_df.head(max_rows)
        analysis_summary = str(safe_locals.get("analysis_summary", "")).strip()
        chart_hint = to_jsonable(safe_locals.get("chart_hint", {}))
        table_rows = to_jsonable(result_df.to_dict(orient="records"))

        return ToolResult(
            tool_name=self.name,
            success=True,
            summary=analysis_summary or f"分析代码执行成功，生成 {len(table_rows)} 行结果。",
            data={
                "columns": list(result_df.columns),
                "row_count": len(table_rows),
                "table_rows": table_rows,
                "stdout": output_buffer.getvalue(),
                "chart_hint": chart_hint,
            },
        )
