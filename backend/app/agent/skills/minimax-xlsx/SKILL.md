---
name: minimax-xlsx
summary: 面向 Excel、XLSX、XLSM、CSV、TSV 的表格分析与编辑技能，适用于读取、分析、校验、格式化和生成电子表格任务。
tags:
  - excel
  - xlsx
  - xlsm
  - csv
  - tsv
  - spreadsheet
  - formula
  - pivot-table
  - financial-model
triggers:
  - spreadsheet
  - excel
  - .xlsx
  - .xlsm
  - .csv
  - .tsv
  - pivot table
  - financial model
  - formula
  - 表格
  - 电子表格
  - Excel
  - xlsx
version: "1.0"
source_repo: "MiniMax-AI/skills"
source_path: "skills/minimax-xlsx"
---

# MiniMax XLSX Skill

用于处理 Excel 与电子表格分析任务，包括读取现有工作簿、理解字段结构、校验公式、生成表格结果，以及在保持结构完整的前提下对表格进行编辑或格式化。

## Use Cases

- 读取并分析 `.xlsx`、`.xlsm`、`.csv`、`.tsv`
- 根据现有表格回答分析问题
- 生成适合导出到 Excel 的表格结果
- 处理公式、透视表、财务模型相关需求
- 在用户明确要求时，强调保留原始工作簿结构和格式

## Guidance

- 当用户问题与 Excel、XLSX、电子表格、公式、透视表、财务模型有关时，应优先考虑本技能。
- 对“分析已有表格”的请求，应优先关注字段结构、数值列、日期列、公式列和汇总关系。
- 对“生成新表格/导出结果”的请求，应产出结构清晰、字段命名稳定、便于后续写入 Excel 的结果。
- 对“编辑已有工作簿”的请求，应强调最小改动、保留原始内容、避免破坏原表结构。

## Operating Notes

- 项目当前的 agent 仅将技能作为“能力提示”和“提示增强”来源，不直接执行外部 skill 自带脚本。
- 因此本技能在当前仓库中的作用是帮助模型在遇到 Excel / xlsx 相关任务时选择更合适的分析思路、输出结构和注意事项。
