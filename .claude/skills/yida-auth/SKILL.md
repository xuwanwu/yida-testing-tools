---
name: yida-auth
description: 宜搭统一鉴权技能，整合设计器登录态管理（Cookie + CSRF）和官方服务端 API 鉴权（access_token），支持登录、刷新 Token 和退出登录。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-auth
  version: 2.0.0
  tags:
    - yida
    - auth
    - login
    - cookie
    - token
    - api
---

# 宜搭统一鉴权技能

## 概述

本技能整合了宜搭平台的所有鉴权能力：

- **设计器登录态管理**：通过 Playwright 管理 Cookie 持久化和扫码登录，获取 CSRF Token
- **官方服务端 API 鉴权**：读取 appKey/appSecret 配置，获取并缓存 access_token
- **退出登录**：清空本地 Cookie 缓存，切换账号或组织

> 💡 **双轨鉴权说明**：
> - `yida-login` 负责设计器 Web 会话：Cookie + CSRF（用于表单设计、页面发布等设计器操作）
> - `yida-server-auth` 负责官方服务端 API：access_token（用于记录 CRUD、流程、任务等业务 API）

## 何时使用

当以下场景发生时使用此技能：

### 设计器登录态（login.py）
- 首次使用宜搭技能，需要扫码登录
- Cookie 过期或失效，需要重新登录
- 其他技能调用时提示登录态异常
- 用户要求手动执行登录

### 服务端 API 鉴权（server-auth.js）
- 需要调用宜搭官方服务端 API
- 需要为记录 CRUD、流程、任务类 skill 准备 access_token
- 需要检查 appKey/appSecret 配置是否有效
- 需要刷新本地缓存的服务端 token

### 退出登录（logout.py）
- 需要切换账号或切换组织
- Cookie 失效且无法自动刷新
- 用户主动要求退出登录

---

## 使用方式

### 1. 设计器登录

```bash
python3 .claude/skills/yida-auth/scripts/login.py
```

**触发登录**：首次运行或 Cookie 失效时自动弹出浏览器引导扫码登录。

**刷新 CSRF Token**：
```bash
python3 .claude/skills/yida-auth/scripts/login.py --refresh-csrf
```

**输出格式**（成功后最后一行 JSON）：
```json
{
  "csrf_token": "b2a5d192-db90-484c-880f-9b48edd396d5",
  "corp_id": "ding9a0954b4f9d9d40ef5bf40eda33b7ba0",
  "user_id": "19552253733782",
  "base_url": "https://abcd.aliwork.com",
  "cookies": [...]
}
```

> ⚠️ **重要**：`base_url` 是登录后浏览器**实际跳转到的域名**，而非 `config.json` 中配置的 `loginUrl`。后续所有 API 请求都会使用这个 `base_url`。

### 2. 服务端 API 鉴权

#### 配置方式

**方式 1：config.local.json（推荐）**

在项目根目录复制 `config.local.example.json` 为 `config.local.json`，填入：

```json
{
  "loginUrl": "https://www.aliwork.com/workPlatform",
  "defaultBaseUrl": "https://www.aliwork.com",
  "serverAuth": {
    "appKey": "dingxxxx",
    "appSecret": "xxxx",
    "systemToken": "hexxxx",
    "userId": "manager123",
    "agentId": "123456789",
    "corpId": "dingxxxxxxxxxxxxxxxx",
    "tokenUrl": "https://api.dingtalk.com/v1.0/oauth2/accessToken",
    "apiBaseUrl": "https://api.dingtalk.com"
  }
}
```

**方式 2：环境变量**

```bash
export DINGTALK_APP_KEY=dingxxxx
export DINGTALK_APP_SECRET=xxxx
export DINGTALK_SYSTEM_TOKEN=hexxxx
export DINGTALK_USER_ID=manager123
export DINGTALK_AGENT_ID=123456789
export DINGTALK_CORP_ID=dingxxxxxxxxxxxxxxxx
```

#### 执行鉴权

```bash
node .claude/skills/yida-auth/scripts/server-auth.js
```

也支持显式传入参数：
```bash
node .claude/skills/yida-auth/scripts/server-auth.js \
  --app-key dingxxxx \
  --app-secret xxxx \
  --system-token hexxxx \
  --user-id manager123 \
  --agent-id 123456789 \
  --corp-id dingxxxxxxxxxxxxxxxx
```

**输出格式**（成功后最后一行 JSON）：
```json
{
  "mode": "token",
  "cached": false,
  "appKey": "dingxxxx",
  "userId": "manager123",
  "hasSystemToken": true,
  "agentId": "123456789",
  "corpId": "dingxxxxxxxxxxxxxxxx",
  "tokenUrl": "https://api.dingtalk.com/v1.0/oauth2/accessToken",
  "apiBaseUrl": "https://api.dingtalk.com",
  "accessToken": "xxxx",
  "expiresAt": "2026-03-13T08:30:00.000Z",
  "expiresIn": 7200,
  "stateFile": ".cache/yida-state.json"
}
```

### 3. 退出登录

```bash
python3 .claude/skills/yida-auth/scripts/logout.py
```

或者直接清空 Cookie 缓存：
```bash
echo -n "" > .cache/cookies.json
```

**适用场景**：
- 需要切换账号或切换组织
- Cookie 失效且无法自动刷新
- 用户主动要求退出登录

> **注意**：Cookie 缓存文件位于**项目根目录**的 `.cache/` 目录下。退出登录不影响已部署的页面和已保存的数据。

---

## 工作流程

### login.py 工作流程

1. 检查本地是否存在 `.cache/cookies.json` 缓存（包含 Cookie 和 `base_url`）
2. 若存在，**直接从 Cookie 中提取** `csrf_token`（`tianshu_csrf_token`）、`corp_id` 和 `user_id`（`tianshu_corp_user`），无需访问任何页面
3. 若 Cookie 中无 `tianshu_csrf_token`，视为失效，打开有头浏览器让用户扫码登录
4. 登录成功后直接从 Cookie 中提取所需信息，保存 Cookie 和 `base_url`（从登录后实际跳转的 URL 获取）

### server-auth.js 工作流程

1. 从 `config.local.json` / 环境变量 / `config.json` 读取 `appKey`、`appSecret` 等配置
2. 检查 `.cache/yida-state.json` 中是否存在有效的 `accessToken`
3. 若 token 有效且未过期，直接返回缓存状态
4. 若 token 不存在或已过期，调用 `tokenUrl` 获取新 token
5. 将 token 元数据（不含 `appSecret`、`systemToken`）写入 `.cache/yida-state.json`

---

## 前置依赖

### login.py
- Python 3.12+
- playwright（`pip install playwright && playwright install chromium`）

### server-auth.js
- Node.js

---

## 文件结构

```
yida-auth/
├── SKILL.md                # 本文档
└── scripts/
    ├── login.py            # 设计器登录脚本
    ├── logout.py           # 退出登录脚本
    └── server-auth.js      # 服务端 API 鉴权脚本

项目根目录/
├── config.json             # 全局配置（loginUrl、defaultBaseUrl）
├── config.local.json       # 本地私密配置（serverAuth）
└── .cache/
    ├── cookies.json        # 设计器登录态缓存
    └── yida-state.json     # 服务端 token 缓存
```

---

## 错误处理机制

各 skill 脚本通过解析接口响应体的 `errorCode` 字段来判断登录态异常，并自动调用本技能处理：

| errorCode | 含义 | 处理方式 |
| --- | --- | --- |
| `"TIANSHU_000030"` | csrf 校验失败（csrf_token 过期） | 调用 `login.py --refresh-csrf` 无头刷新 csrf_token，无需重新扫码 |
| `"307"` | 登录状态已过期（Cookie 失效） | 调用 `login.py` 触发完整重新登录（可能需要扫码） |

> **注意**：错误判断基于响应体 JSON 的 `errorCode` 字段，而非 HTTP 状态码。

---

## 与其他技能配合

- **yida-resources**：创建应用/页面时自动调用本技能获取登录态
- **yida-publish**：发布时自动调用本技能获取登录态
- **yida-data**：操作表单数据时需要先调用本技能（server-auth.js）获取 access_token
- **yida-workflow**：流程和任务操作时需要先调用本技能（server-auth.js）获取 access_token

---

## 常见问题

**Q：发布时提示登录失效怎么办？**
```bash
python3 .claude/skills/yida-auth/scripts/logout.py
# 然后重新执行发布命令，会自动触发扫码登录
```

**Q：一直登录失败怎么办？**
提示登录失败，请联系开发同学@天晟。

**Q：服务端 API 鉴权失败？**
检查 `config.local.json` 或环境变量中的 `appKey`、`appSecret`、`systemToken` 是否正确。

**Q：如何查看当前 token 状态？**
查看 `.cache/yida-state.json` 文件，其中包含 `accessToken`、`expiresAt` 等信息。

**Q：两种鉴权方式有什么区别？**
- **设计器登录态（Cookie/CSRF）**：用于表单设计、页面发布等设计器操作
- **服务端 API 鉴权（access_token）**：用于记录 CRUD、流程、任务等业务 API
