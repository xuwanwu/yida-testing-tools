---
name: yida-form-records
description: 宜搭表单业务数据操作技能。通过官方服务端 API 对表单实例执行 create/get/list/update/upsert/delete。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-form-records
  version: 1.0.0
  tags:
    - yida
    - records
    - form
    - openapi
---

# 宜搭表单业务数据技能

## 概述

本技能面向“业务数据记录”，不是 schema 设计。

它当前支持：

- 新增表单实例
- 查询单条表单实例
- 分页查询表单实例列表
- 更新表单实例
- 按条件新增或更新表单实例
- 删除表单实例

删除能力走官方 `yida_1.0` 接口 `POST /v1.0/yida/forms/instances/batchRemove`。

## 依赖

需要先准备服务端鉴权：

```bash
node .claude/skills/yida-server-auth/scripts/server-auth.js
```

并在 `config.local.json`、`config.json` 或环境变量中提供：

- `appKey`
- `appSecret`
- `systemToken`
- `userId`

## 常用命令

```bash
node .claude/skills/yida-form-records/scripts/records.js create <appType> <formUuid> '<json>'
node .claude/skills/yida-form-records/scripts/records.js get <formInstanceId> --app-type <appType> --form-uuid <formUuid>
node .claude/skills/yida-form-records/scripts/records.js list <appType> <formUuid> --filters '<json>' --page 1 --page-size 20
node .claude/skills/yida-form-records/scripts/records.js update <appType> <formUuid> <formInstanceId> '<json>'
node .claude/skills/yida-form-records/scripts/records.js upsert <appType> <formUuid> '<json>' --search-condition '<json>'
node .claude/skills/yida-form-records/scripts/records.js delete <formInstanceId> --app-type <appType> --form-uuid <formUuid>
```

支持将 JSON 写到文件后通过 `@path/to/file.json` 传入。

删除命令还支持两个可选参数：

- `--asynchronous-execution true|false`
- `--execute-expression true|false`
