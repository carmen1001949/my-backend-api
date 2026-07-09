# 在线问诊 · 实时聊天

Express + Socket.io 后端 + Next.js 前端，支持 **Supabase Auth 登录**、**多房间**、**图片消息** 和 PostgreSQL 持久化。

## 功能

| 功能 | 说明 |
|------|------|
| Supabase Auth | 邮箱注册/登录，JWT 鉴权 |
| 多房间 | 创建房间、加入公开房间、房间列表 |
| 实时聊天 | Socket.io 广播，在线人数同步 |
| 图片消息 | 上传至 Supabase Storage，URL 存入数据库 |
| 历史记录 | PostgreSQL 持久化，进入房间自动加载 |
| **AI 旁听** | 通义千问等大模型实时分析对话，自动生成辨证报告/病历 |

## 架构

```
frontend (Next.js :3000)
    │  Supabase Auth          ← 登录/注册
    │  Supabase Storage       ← 图片上传
    │  REST  /api/*           ← 房间、历史消息（Bearer Token）
    │  WS    message:*        ← 实时消息（Socket Auth）
    ▼
backend (Express + Socket.io :3001)
    │  verify JWT via Supabase Admin
    │  LLM API (通义千问 / OpenRouter)  ← AI 旁听
    ▼
PostgreSQL / Supabase Database
    └── ai_reports / room_ai_state
```

## 快速开始

### 1. 创建 Supabase 项目

1. 在 [supabase.com](https://supabase.com) 创建项目
2. **Authentication → Providers → Email**：开启 Email 登录（开发环境可关闭「Confirm email」）
3. **Project Settings → API**：复制 `URL`、`anon key`、`service_role key`
4. **Project Settings → Database → Connection string (URI)**：复制数据库连接串

### 2. 创建 Storage 桶（图片消息）

1. 进入 **Storage → New bucket**
2. 名称：`chat-images`，勾选 **Public bucket**
3. 在 **Policies** 中添加策略（或使用 SQL Editor）：

```sql
-- 允许已登录用户上传
CREATE POLICY "Authenticated users can upload chat images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-images');

-- 公开读取
CREATE POLICY "Public read chat images"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'chat-images');
```

### 3. 安装依赖

```bash
cd consultation-chat
npm run install:all
```

### 4. 配置环境变量

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

**backend/.env**

```env
PORT=3001
CLIENT_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://postgres:...@db.xxx.supabase.co:5432/postgres
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# AI 旁听 — 通义千问（DashScope）
LLM_PROVIDER=qwen
LLM_API_KEY=sk-xxx
LLM_MODEL=qwen-plus
# 国际版（马来西亚等）:
# LLM_BASE_URL=https://dashscope-intl.aliyuncs.com/compatible-mode/v1
```

**frontend/.env.local**

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=http://localhost:3001
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 5. 初始化数据库

```bash
npm run db:migrate
```

### 6. 启动

```bash
# 终端 1
npm run dev:backend

# 终端 2
npm run dev:frontend
```

打开 http://localhost:3000 → 注册/登录 → 创建或加入房间 → 开始聊天。

## 多人测试

1. 注册两个账号（如患者 + 健管师，注册时选择不同角色）
2. 用户 A 创建房间
3. 用户 B 在「可加入的公开房间」中点击「加入」
4. 两人进入同一房间，消息实时同步

## AI 旁听助手

AI 作为**隐藏成员**旁听问诊群，患者不可见其输出。

### 工作流程

```
患者发送消息
    → 防抖 4s 后调用 LLM 判断「症状是否描述完整」
    → 完整 → 生成「中医辨证参考报告」
    → 通过 ai:private 私信推送给在线的医师/健管师
    → 存入 ai_reports 表

医师/健管师点击「结束问诊 · 生成病历」
    → 调用 LLM 生成「电子病历摘要」
    → 同样私信推送 + 持久化
```

### 支持的 LLM 平台

| LLM_PROVIDER | 说明 | LLM_BASE_URL |
|---|---|---|
| `qwen` | 阿里云通义千问 DashScope | 国内默认；国际用 `dashscope-intl.aliyuncs.com` |
| `openrouter` | OpenRouter 聚合平台 | `https://openrouter.ai/api/v1` |
| `openai` | OpenAI 兼容接口 | 自定义 |

API Key 获取：
- 通义千问：[DashScope 控制台](https://dashscope.console.aliyun.com/)
- OpenRouter：[openrouter.ai/keys](https://openrouter.ai/keys)

### 测试 AI 功能

1. 配置 `backend/.env` 中的 `LLM_API_KEY`
2. 运行 `npm run db:migrate`（新增 `ai_reports` / `room_ai_state` 表）
3. 用**患者**账号描述症状（如「头痛一周，下午加重，伴失眠」）
4. 用**医师/健管师**账号进入同一房间 → 顶部出现 AI 面板和辨证报告
5. 点击「结束问诊 · 生成病历」→ 获得电子病历摘要

## API 概览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/sync` | 同步用户资料 |
| GET | `/api/me` | 当前用户 |
| GET | `/api/rooms` | 我的房间 |
| GET | `/api/rooms/public` | 公开房间 |
| POST | `/api/rooms` | 创建房间 |
| POST | `/api/rooms/:id/join` | 加入房间 |
| GET | `/api/rooms/:id/messages` | 历史消息 |
| GET | `/api/rooms/:id/ai-reports` | AI 报告（医师/健管师） |
| POST | `/api/rooms/:id/consultation/end` | 结束问诊，生成病历 |
| GET | `/api/ai/status` | AI 是否已配置 |

## WebSocket 事件

| 事件 | 方向 | 说明 |
|------|------|------|
| `room:join` | C→S | 加入房间（需 JWT） |
| `room:online` | S→C | 在线用户变更 |
| `message:send` | C→S | 发送文本/图片消息 |
| `message:new` | S→C | 新消息广播 |
| `ai:private` | S→C | AI 报告私信（仅医师/健管师） |
| `consultation:end` | C→S | 结束问诊，触发 EMR 生成 |

## 项目结构

```
consultation-chat/
├── backend/
│   ├── src/middleware/auth.js   # JWT 验证
│   ├── src/lib/supabase.js      # Supabase Admin
│   ├── src/ai/observer.js       # AI 旁听逻辑
│   ├── src/lib/llm.js           # 大模型 API 客户端
│   ├── src/socket/chat.js       # WebSocket 事件
│   └── src/routes/api.js        # REST API
└── frontend/
    ├── app/login/               # 登录/注册
    ├── app/page.tsx             # 房间列表
    ├── app/rooms/[roomId]/      # 聊天页
    ├── components/consultation/ai-insight-panel.tsx  # AI 报告面板
    ├── lib/auth-context.tsx     # Supabase Auth
    └── lib/storage.ts           # 图片上传
```
