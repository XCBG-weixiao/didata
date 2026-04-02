---
name: python-analysis
summary: 生成可在受限 Python 工具中执行的 pandas 分析代码，并产出结果表。
tags: [python, pandas, analysis]
triggers: [python, pandas, 代码, 分析代码, 趋势分析]
version: 1.0.0
---

# Python Analysis

分析代码必须围绕 DataFrame `df` 编写，并以 `result_df` 作为最终结果。可选生成 `analysis_summary` 和 `chart_hint`，便于右侧工作台联动。

不要依赖文件系统、shell 或不在白名单中的模块。
