# DataPilot

一个正式结构的“数据分析主题” AI Web 项目，包含：

- 高级感落地首页
- 登录与个人模型设置
- 左右双栏 AI 数据分析工作台
- Mini-Agent 风格后端架构
- Skills 自动扫描
- Tools 执行链路
- Trace / Code / Charts / Tables / Report 联动

## 技术栈

- Frontend: Next.js 15 + TypeScript + Tailwind CSS + shadcn 风格组件
- Backend: FastAPI + SQLModel
- Database: SQLite
- Charts: ECharts
- Auth: JWT Cookie
- Streaming: SSE

## 默认管理员

- 用户名：`admin`
- 密码：`crj`

## 目录结构

```text
didata/
  frontend/
  backend/
    app/
      api/
      core/
      agent/
        agent.py
        llm.py
        memory.py
        context_manager.py
        tracer.py
        tool_registry.py
        skill_loader.py
        schemas.py
        prompts/
        skills/
        tools/
      models/
      services/
      db/
      schemas/
  docs/
  sample-data/
  docker-compose.yml
```

## 本地启动

### 方式一：分别启动前后端

1. 后端

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
# windows ： .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

2. 前端

```bash
cd frontend
npm install
npm run dev
```

3. 访问地址

- 前端：[http://localhost:3000](http://localhost:3000)
- 后端 API：[http://localhost:8000](http://localhost:8000)

### 方式二：Docker Compose

```bash
docker compose up --build
```

## 环境变量

先复制示例文件：

- 根目录：`.env.example -> .env`
- 前端：`frontend/.env.example -> frontend/.env.local`
- 后端：`backend/.env.example -> backend/.env`（可选）

关键变量：

- `SECRET_KEY`
- `FERNET_KEY`
- `CORS_ORIGINS`
- `NEXT_PUBLIC_API_URL`

## 页面说明

### 首页

- 顶部导航：Logo、首页、产品特性、登录
- Hero：品牌化大标题、科技感背景、主 CTA “开始对话”
- 特性区：自然语言分析数据、自动图表、代码与报告、过程可追踪

### 工作台

- 顶部：Logo、当前会话、用户菜单
- 主体左右分栏：
  - 左侧：会话历史 + 聊天区 + 输入框
  - 右侧：Trace / Code / Charts / Tables / Report
- 右侧不是普通日志列表，而是按 `step_index` 组织的可视化步骤流

## 已实现 API

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/me`
- `GET /api/settings`
- `PUT /api/settings`
- `POST /api/settings/test-connection`
- `GET /api/conversations`
- `POST /api/conversations`
- `GET /api/conversations/{id}`
- `POST /api/conversations/{id}/messages`
- `POST /api/uploads/csv`
- `GET /api/artifacts/{id}`
- `GET /api/traces/{conversation_id}`

## 数据模型

- `users`
- `user_settings`
- `conversations`
- `messages`
- `trace_events`
- `artifacts`

## Happy Path

1. 打开首页，点击“开始对话”
2. 使用 `admin / crj` 登录
3. 进入“个人账号 / 设置”
4. 配置：
   - LLM API Key
   - Base URL
   - Model
5. 点击 `Test Connection`
6. 进入工作台
7. 上传 `sample-data/sales_demo.csv`
8. 发送：`帮我分析销售趋势并给出关键洞察`
9. 观察：
   - 左侧 Assistant 持续流式更新
   - 右侧 Trace 展示步骤流
   - Code 展示 Python / SQL
   - Charts 展示 ECharts 图
   - Tables 展示执行结果表
   - Report 展示最终 Markdown 报告

## 如何新增一个 Skill

1. 新建目录：

```text
backend/app/agent/skills/my-new-skill/
```

2. 新建 `SKILL.md`

示例：

```md
---
name: anomaly-detection
summary: 识别时间序列或指标中的异常点并给出解释建议。
tags: [anomaly, outlier]
triggers: [异常, 波动, outlier]
version: 1.0.0
---

# Anomaly Detection

用于在结果表或原始指标中发现异常峰值、异常下降和离群点。
```

3. 重启后端

不需要改业务代码，`SkillLoader` 会自动扫描并加入 registry。

## 为什么这个 Skill 机制符合 Mini-Agent 风格

- Skills 与主业务逻辑解耦
- 通过目录扫描自动发现
- 通过 registry 统一管理
- Agent 执行循环中按意图检索和选择
- 前端只展示 skill 名称与摘要，不暴露 SKILL 原文
- 能平滑扩展到更多 skill、tool 和外部接口

详细说明见 [docs/architecture.md](docs/architecture.md)。
