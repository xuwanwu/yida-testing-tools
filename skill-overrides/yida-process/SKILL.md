---
name: yida-process
description: 宜搭流程与模板技能。通过官方服务端 API 支持发起流程、查询单个流程实例、分页查询流程实例和流程实例 ID，并支持通过 workflow_1.0 终止审批实例与删除流程模板。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-process
  version: 1.0.0
  tags:
    - yida
    - process
    - workflow
    - openapi
---

# 宜搭流程实例技能

## 概述

本技能面向“流程实例运行态 + 流程模板管理”，不是页面 schema 设计。

它当前支持：

- 发起新的流程实例
- 查询单个流程实例详情
- 分页查询流程实例详情
- 按条件查询流程实例 ID
- 终止审批流程实例
- 删除流程模板

当前对 `delete` 的处理是：

- 如果用户明确要求删除流程实例，脚本会返回结构化 `unsupported`
- 原因是截至 2026-03-14，当前公开 `workflow_1.0` 与 `yida_2.0` Go SDK 中仍未定位到稳定可用的删除流程实例接口

模板删除走官方 `workflow_1.0` 接口：

- `DELETE /v1.0/workflow/processCentres/schemas`
- 查询参数：`processCode`、可选 `cleanRunningTask`

## 前置条件

需要先准备服务端鉴权：

```bash
node .claude/skills/yida-server-auth/scripts/server-auth.js
```

并在 `config.local.json`、`config.json` 或环境变量中提供：

- `appKey`
- `appSecret`

如果使用 `start/get/list/list-ids`，还需要：

- `systemToken`
- `userId`

如果使用 `terminate`，至少需要：

- `userId` 或显式传入 `--operating-user-id`

## 常用命令

```bash
node .claude/skills/yida-process/scripts/process.js start <appType> <formUuid> '<json>'
node .claude/skills/yida-process/scripts/process.js get <processInstanceId> --app-type <appType> --form-uuid <formUuid>
node .claude/skills/yida-process/scripts/process.js list <appType> <formUuid> --page 1 --page-size 20
node .claude/skills/yida-process/scripts/process.js list-ids <appType> <formUuid> --page 1 --page-size 20
node .claude/skills/yida-process/scripts/process.js terminate <processInstanceId> --operating-user-id <id> --remark "撤销原因"
node .claude/skills/yida-process/scripts/process.js delete-template <processCode> --clean-running-task true
```

支持将 JSON 写到文件后通过 `@path/to/file.json` 传入。
