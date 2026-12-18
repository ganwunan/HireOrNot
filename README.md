# HireOrNot

> **Get rejected here, not in real life.**
> 在这里被拒绝，总比在现实中好。

一个由 AI 驱动的**求职模拟面试与评估**产品。大多数工具在帮你「准备面试」，而 HireOrNot 在回答一个更残酷的问题：**你现在去面试，会不会被刷掉？**

我们不是告诉你「不行」，而是告诉你怎么「变成行」。

---

## 产品定位

一个会「拒绝你」的 AI 面试官 —— 基于真实岗位，评估候选人拿到 Offer 的概率，并给出可执行的改进路径。

### 核心差异

| 传统工具 | HireOrNot |
| --- | --- |
| 只问问题 | 评估结果 + 给出路径 |
| 泛化建议 | 岗位定制分析 |
| 单次工具 | 长期成长系统 |

### 完整流程

```
上传简历 + 输入岗位
      ↓
获取公司情报
      ↓
AI 模拟面试（连续追问）
      ↓
评分 + Offer 概率
      ↓
能力差距图谱（Gap Map）
      ↓
优化路径
      ↓
存入成长档案
```

---

## 功能模块

| 页面 | 说明 |
| --- | --- |
| **实验室** | 上传简历 + 岗位 → 生成评估报告（匹配度、Offer 概率、能力雷达图、核心短板、优化路径） |
| **岗位库** | 预置岗位，一键带入实验室 |
| **模拟面试** | 聊天式 AI 面试，连续追问、戳穿水分，模拟真实高压面试 |
| **情报中心** | 生成目标公司的情报简报（概述 / 文化 / 面试重点 / 风险） |
| **任务日志** | 6 步评估流程清单，按进度点亮 |
| **成长记录** | 能力维度得分 + 行动路线图（优化路径） |

---

## 技术栈

- **前端**：React 19 + TypeScript + Vite + Tailwind CSS v4 + lucide-react
- **后端**：Node.js + Express + TypeScript（tsx）
- **AI**：[DeepSeek](https://platform.deepseek.com)（`deepseek-chat` 模型，OpenAI 兼容接口）
- **简历解析**：pdf-parse

---

## 快速开始

### 环境要求

- Node.js ≥ 18

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env.local`，填入你的 DeepSeek API Key：

```bash
cp .env.example .env.local
```

编辑 `.env.local`：

```env
DEEPSEEK_API_KEY=sk-你的密钥
```

> Key 从 [platform.deepseek.com](https://platform.deepseek.com) 获取。可选项：
> - `DEEPSEEK_MODEL`：默认 `deepseek-chat`
> - `DEEPSEEK_BASE_URL`：默认 `https://api.deepseek.com`

### 3. 启动（前后端分离）

```bash
npm run dev
```

- 后端 API：http://localhost:3000
- 前端页面：**http://localhost:5173**（浏览器访问这个地址）

> `npm run dev` 用 concurrently 同时启动后端（tsx watch）与前端（vite），前端已配置 `/api` 代理到后端 3000 端口，无需手动处理跨域。

---

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 同时启动后端 + 前端（开发模式，热更新） |
| `npm run dev:server` | 仅启动后端（3000 端口） |
| `npm run dev:client` | 仅启动前端（Vite） |
| `npm run build` | 构建前端到 `dist/` |
| `npm run preview` | 预览构建产物 |
| `npm run lint` | 代码检查 |
| `npm run start` | 仅启动后端（生产模式） |

---

## API 接口

### `GET /api/health`

健康检查。

```json
{
  "status": "ok",
  "aiConfigured": true,
  "model": "deepseek-chat",
  "pdfParseLoaded": true
}
```

### `POST /api/analyze`

上传简历并分析（`multipart/form-data`）。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `company` | string | 目标公司名称 |
| `jd` | string | 职位描述 |
| `resume` | file | 简历 PDF（≤10MB） |

返回：匹配度、优势、短板、面试问题、综合评价、`_resumeText`（解析出的简历文本）。

### `POST /api/interview`

模拟面试对话（`application/json`）。

```json
{
  "messages": [{ "role": "user", "content": "..." }]
}
```

返回：`{ "reply": "面试官追问" }`

### `POST /api/intel`

公司情报简报（`application/json`）。

```json
{ "company": "腾讯", "jd": "..." }
```

返回：概述、文化、面试重点、风险。

### `POST /api/gapmap`

能力差距图谱 + Offer 概率（`application/json`）。

```json
{ "resumeText": "...", "jd": "...", "company": "..." }
```

返回：`offerProbability`、`dimensions`（能力维度）、`fatalProblems`（核心短板）、`actionPlan`（优化路径）。

---

## 项目结构

```
HireOrNot/
├── server.ts              # Express 后端（纯 API，含 DeepSeek 调用）
├── vite.config.ts         # Vite 配置（/api 代理到后端）
├── .env.example           # 环境变量模板
├── src/                   # React 前端
│   ├── main.tsx           # 入口
│   ├── App.tsx            # 应用壳（侧栏导航 + 页面路由 + 全局状态）
│   ├── index.css          # Tailwind 主题（橙色 brand + 中性 ink）
│   ├── types.ts           # 类型定义
│   ├── verdict.ts         # 评分/Offer 结论判定
│   ├── components/
│   │   ├── ScoreRing.tsx  # 环形评分图
│   │   └── RadarChart.tsx # 能力雷达图（SVG）
│   └── pages/
│       ├── Lab.tsx        # 实验室（配置 + 报告）
│       ├── Jobs.tsx       # 岗位库
│       ├── Interview.tsx  # 模拟面试（聊天式）
│       ├── Intel.tsx      # 情报中心
│       ├── Log.tsx        # 任务日志
│       └── Growth.tsx     # 成长记录
└── uploads/               # 上传临时目录
```

---

## 说明

- 未配置 `DEEPSEEK_API_KEY` 时，`/api/analyze` 会降级为本地关键词打分，保证服务可用；其余接口返回友好的降级文案。
- 简历支持 PDF 格式（≤10MB），通过 pdf-parse 提取文本后交由 DeepSeek 分析。
- 前端采用轻量 state 路由（无 react-router 依赖），全局会话状态（简历文本 / 公司 / JD / 分析结果）跨页面共享。
