# DataPilot 架构说明

## 1. 总体结构

本项目采用前后端分离：

- `frontend/`：Next.js + TypeScript + Tailwind + shadcn 风格组件
- `backend/`：FastAPI + SQLModel + SQLite
- `sample-data/`：默认示例 CSV
- `docs/`：架构与说明文档

## 2. Mini-Agent 风格映射

后端 Agent 目录为 `backend/app/agent/`，核心职责映射如下：

- `agent.py`
  - 主执行循环（execution loop）
  - 负责多步计划、skill 选择、tool 调用、最终答复生成
- `llm.py`
  - OpenAI-compatible 模型调用层
  - 从当前登录用户设置读取 `api_key / base_url / model`
- `memory.py`
  - 会话级持久化记忆
  - 对应 SessionNoteTool 写入的数据
- `context_manager.py`
  - 聚合最近消息、会话笔记、最新 CSV、可用 skills
- `tracer.py`
  - 结构化 trace 事件持久化与 SSE 推送
- `tool_registry.py`
  - 统一注册工具并记录输入输出
- `skill_loader.py`
  - 自动扫描 `skills/*/SKILL.md`
  - 读取 metadata、summary、description，建立 skill registry
- `tools/`
  - Python 执行、CSV 预览、字段概览、图表配置、产物存储、会话笔记
- `prompts/`
  - 内部 prompt 构造器，仅供 Agent 内部使用

## 3. Skills 为什么符合 Mini-Agent 思路

本项目的 skills 机制具备以下特点：

1. `backend/app/agent/skills/` 下每个 skill 都是独立目录。
2. 每个 skill 至少包含一个 `SKILL.md`。
3. `SkillLoader` 启动时会自动扫描所有 `*/SKILL.md`，无需手工硬编码。
4. 新增 skill 目录后，只需重启后端即可自动识别。
5. Agent 内部使用 skill 全文进行决策，但前端只会看到 `skill_name + summary + selected record`，不会暴露原文。
6. Skill registry 与业务 API 解耦，后续可平滑扩展到更多 skill、更多 tool，甚至 MCP。

## 4. Trace 设计

Trace 使用 `trace_events` 表持久化，事件结构为：

- `id`
- `conversation_id`
- `message_id`
- `step_index`
- `event_type`
- `title`
- `content`
- `payload_json`
- `created_at`

事件类型包含：

- `step_started`
- `thought_summary`
- `selected_skill`
- `selected_tool`
- `tool_input`
- `tool_output`
- `artifact_generated`
- `final_answer`

前端不会显示原始隐藏推理，只展示可面向用户理解的 reasoning summary / action trace。

## 5. 数据与安全

- 认证采用 FastAPI + JWT Cookie
- 原型默认管理员：
  - `username: admin`
  - `password: crj`
- 用户模型设置保存在 `user_settings`
- API Key 仅在后端加密存储，前端只拿到掩码
- Python 工具使用 AST 校验 + 限制 builtins + 禁止 shell/OS 模块

## 6. 可扩展点

- 新增 Tool：放到 `backend/app/agent/tools/` 并注册到 `tool_registry.py`
- 新增 Skill：新增 `backend/app/agent/skills/<slug>/SKILL.md`
- 新增模型供应商：只要兼容 OpenAI API，即可通过用户设置切换
- 新增 MCP：可在 Agent 层加一层外部 connector，不影响现有页面结构
