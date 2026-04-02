---
name: data-cleaning
summary: 清理 CSV 字段中的缺失值、异常格式和时间列，确保后续分析稳定执行。
tags: [csv, cleaning, quality, missing]
triggers: [清洗, 缺失值, 数据质量, 异常值, 字段规范]
version: 1.0.0
---

# Data Cleaning

在执行分析前，优先检查时间字段、主指标字段和明显缺失值。如果数据量不大，先给出字段级概览，再决定是否需要标准化处理。

当用户上传 CSV 时，这个技能负责提醒 Agent 先看 preview、summary，再进入图表或代码生成阶段。
