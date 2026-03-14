---
name: yida-server-auth
description: 宜搭官方服务端鉴权技能。读取 config.local.json / 环境变量 / config.json 中的 appKey、appSecret，获取并缓存 access_token，供官方服务端 API、记录 CRUD、流程和任务技能复用。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-server-auth
  version: 1.0.0
  tags:
    - yida
    - auth
    - token
    - api
---

# 宜搭服务端鉴权技能

## 概述

本技能负责宜搭官方服务端 API 的 `access_token` 鉴权，不替代现有的扫码登录能力。

- `yida-login` 负责设计器 Web 会话：Cookie + CSRF
- `yida-server-auth` 负责官方服务端 API：`access_token`

后续凡是涉及：

- 表单业务数据 CRUD
- 流程实例操作
- 任务审批
- 附件接口

都应优先复用本技能产出的 token 状态。

## 何时使用

当以下场景发生时使用此技能：

- 需要调用宜搭官方服务端 API
- 需要为记录 CRUD、流程、任务类 skill 准备 `access_token`
- 需要检查 `appKey/appSecret` 配置是否有效
- 需要刷新本地缓存的服务端 token

## 配置方式

### 方式 1：config.local.json（推荐）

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

### 方式 2：环境变量

```bash
export DINGTALK_APP_KEY=dingxxxx
export DINGTALK_APP_SECRET=xxxx
export DINGTALK_SYSTEM_TOKEN=hexxxx
export DINGTALK_USER_ID=manager123
export DINGTALK_AGENT_ID=123456789
export DINGTALK_CORP_ID=dingxxxxxxxxxxxxxxxx
```

## 使用方式

```bash
node .claude/skills/yida-server-auth/scripts/server-auth.js
```

也可以显式传入：

```bash
node .claude/skills/yida-server-auth/scripts/server-auth.js \
  --app-key dingxxxx \
  --app-secret xxxx \
  --system-token hexxxx \
  --user-id manager123 \
  --agent-id 123456789 \
  --corp-id dingxxxxxxxxxxxxxxxx
```

## 输出

成功后，最后一行输出 JSON：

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
  "stateFile": "C:/project/.cache/yida-state.json"
}
```

## 状态文件

本技能会把非交互态元数据写到项目根目录：

```text
.cache/yida-state.json
```

当前会保存：

- `appKey`
- `agentId`
- `corpId`
- `userId`
- `tokenUrl`
- `apiBaseUrl`
- `accessToken`
- `expiresAt`

`appSecret` 和 `systemToken` 不写入状态文件，需继续从 `config.local.json`、`config.json` 或环境变量读取。
