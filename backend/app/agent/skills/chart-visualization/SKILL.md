---
name: chart-visualization
summary: 面向数据可视化的图表技能，帮助根据数据特征选择合适图表类型，并组织生成图表所需的参数结构。
tags:
  - chart
  - visualization
  - graph
  - dashboard
  - line-chart
  - bar-chart
  - pie-chart
  - scatter
  - treemap
  - sankey
  - map
triggers:
  - visualize data
  - generate chart
  - create chart
  - show chart
  - dashboard
  - 图表
  - 可视化
  - 趋势图
  - 柱状图
  - 饼图
  - 折线图
  - 散点图
  - 地图
version: "1.0"
source_repo: "antvis/chart-visualization-skills"
source_path: "skills/chart-visualization"
---

# Chart Visualization Skill

用于把结构化数据转成图表方案。它强调根据数据特征和分析目标选择最合适的图表类型，并整理生成图表所需的参数，包括数据字段、标题、主题和样式。

## Use Cases

- 根据表格结果自动选择折线图、柱状图、饼图、散点图等常见图表
- 为时间序列、分类比较、占比分析、相关性分析选择合适可视化方式
- 为图表生成阶段提供更明确的 chart goal 和字段映射
- 支持更复杂的可视化方向，如 treemap、sankey、地图、组织结构图等

## Guidance

- 当用户明确要求“画图”“可视化”“生成图表”“做 dashboard”时，应优先考虑本技能。
- 时间序列优先考虑 line / area / dual-axes。
- 分类对比优先考虑 bar / column / histogram。
- 占比与层级关系优先考虑 pie / treemap。
- 关系与流向优先考虑 scatter / sankey / venn。
- 地理相关优先考虑 district map / pin map / path map。

## Operating Notes

- 当前仓库中的 agent 不直接调用外部 skill 自带的 Node 脚本生成图片，而是把本技能作为图表选择与参数组织的能力提示。
- 在本项目里，本技能会增强模型在生成 `chart_goal`、图表字段映射和图表说明时的判断质量，并与现有 `chart_spec_tool` 协同工作。
