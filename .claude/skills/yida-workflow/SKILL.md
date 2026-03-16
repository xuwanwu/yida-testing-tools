---
name: yida-workflow
description: 宜搭流程与任务技能，整合流程实例管理和任务审批能力，支持发起流程、查询流程实例、审批任务、代理任务等完整工作流操作。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-workflow
  version: 2.0.0
  tags:
    - yida
    - workflow
    - process
    - task
    - agent
    - openapi
---

# 宜搭流程与任务技能

## 概述

本技能整合了宜搭平台的所有流程与任务能力：

- **流程实例管理**：发起流程、查询单个/批量流程实例、终止流程、删除流程模板
- **任务审批**：查询待办任务、同意/拒绝审批、转交任务、添加评论
- **代理任务**：创建、查询、更新、撤销代理关系

> 💡 **工作流生命周期管理**：从流程发起到任务审批，提供完整的流程管理能力。

## 何时使用

当以下场景发生时使用此技能：

### 流程实例管理
- 需要发起新的流程实例
- 需要查询流程实例详情或列表
- 需要终止正在运行的审批流程
- 需要删除流程模板

### 任务审批
- 需要查询当前用户的待办任务
- 需要同意或拒绝审批任务
- 需要将任务转交给其他人
- 需要为流程添加评论

### 代理任务
- 需要设置任务代理人
- 需要查询或更新代理关系
- 需要撤销代理授权

---

## 前置条件

需要先调用 `yida-auth` 的 `server-auth.js` 获取 access_token，并在 `config.local.json`、`config.json` 或环境变量中提供：

- `appKey`
- `appSecret`

如果使用流程实例操作（start/get/list/list-ids），还需要：
- `systemToken`
- `userId`

如果使用代理任务命令，还需要：
- `corpId`
- `systemToken`
- `userId`

如果使用审批任务命令，至少需要：
- `userId` 或显式传入 `actionerUserId`/`operateUserId`/`commentUserId`

---

## 使用方式

### 1. 流程实例管理

#### 发起流程实例

```bash
node .claude/skills/yida-workflow/scripts/process.js start <appType> <formUuid> '<json>'
```

**示例**：
```bash
node .claude/skills/yida-workflow/scripts/process.js start APP_XXX FORM-XXX '{"textField_xxx":"张三"}'
```

支持将 JSON 写到文件后通过 `@path/to/file.json` 传入。

#### 查询单个流程实例

```bash
node .claude/skills/yida-workflow/scripts/process.js get <processInstanceId> --app-type <appType> --form-uuid <formUuid>
```

#### 分页查询流程实例列表

```bash
node .claude/skills/yida-workflow/scripts/process.js list <appType> <formUuid> --page 1 --page-size 20
```

**参数说明**：
- `--page`（可选）：页码，默认 1
- `--page-size`（可选）：每页条数，默认 10

#### 按条件查询流程实例 ID

```bash
node .claude/skills/yida-workflow/scripts/process.js list-ids <appType> <formUuid> --page 1 --page-size 20
```

#### 终止审批流程实例

```bash
node .claude/skills/yida-workflow/scripts/process.js terminate <processInstanceId> --operating-user-id <id> --remark "撤销原因"
```

**参数说明**：
- `<processInstanceId>`（必填）：流程实例 ID
- `--operating-user-id`（必填）：操作人 ID
- `--remark`（可选）：撤销原因

#### 删除流程模板

```bash
node .claude/skills/yida-workflow/scripts/process.js delete-template <processCode> --clean-running-task true
```

**参数说明**：
- `<processCode>`（必填）：流程模板 Code
- `--clean-running-task`（可选）：是否清理运行中任务，默认 false

---

### 2. 任务审批

#### 查询待办任务

```bash
node .claude/skills/yida-workflow/scripts/task.js todo <actionerUserId> --max-results 20 --next-token 0
```

**参数说明**：
- `<actionerUserId>`（必填）：审批人 ID
- `--max-results`（可选）：最大结果数，默认 20
- `--next-token`（可选）：分页 Token，默认 0

#### 同意审批任务

```bash
node .claude/skills/yida-workflow/scripts/task.js approve <processInstanceId> <taskId> --actioner-user-id <id> --remark "同意"
```

**参数说明**：
- `<processInstanceId>`（必填）：流程实例 ID
- `<taskId>`（必填）：任务 ID
- `--actioner-user-id`（必填）：审批人 ID
- `--remark`（可选）：审批意见

#### 拒绝审批任务

```bash
node .claude/skills/yida-workflow/scripts/task.js reject <processInstanceId> <taskId> --actioner-user-id <id> --remark "拒绝原因"
```

#### 转交任务

```bash
node .claude/skills/yida-workflow/scripts/task.js redirect <taskId> <toUserId> --operate-user-id <id> --remark "请协助处理"
```

**参数说明**：
- `<taskId>`（必填）：任务 ID
- `<toUserId>`（必填）：接收人 ID
- `--operate-user-id`（必填）：操作人 ID
- `--remark`（可选）：转交原因

#### 添加评论

```bash
node .claude/skills/yida-workflow/scripts/task.js comment <processInstanceId> "补充说明" --comment-user-id <id>
```

**参数说明**：
- `<processInstanceId>`（必填）：流程实例 ID
- `<comment>`（必填）：评论内容
- `--comment-user-id`（必填）：评论人 ID

---

### 3. 代理任务

#### 创建代理关系

```bash
node .claude/skills/yida-workflow/scripts/task.js create <agentType> <agentUserId> <principalUserId>
```

**参数说明**：
- `<agentType>`（必填）：代理类型
- `<agentUserId>`（必填）：代理人 ID
- `<principalUserId>`（必填）：被代理人 ID

**示例**：
```bash
node .claude/skills/yida-workflow/scripts/task.js create TASK agent123 principal456
```

如果 `agentRangeValue` 内容较长，可以写到文件后通过 `@path/to/file.json` 传入。

#### 查询代理关系

```bash
node .claude/skills/yida-workflow/scripts/task.js list --page 1 --page-size 20
```

#### 更新代理关系

```bash
node .claude/skills/yida-workflow/scripts/task.js update <agentUuid> <agentUserId>
```

**参数说明**：
- `<agentUuid>`（必填）：代理关系 UUID
- `<agentUserId>`（必填）：新代理人 ID

#### 撤销代理关系

```bash
node .claude/skills/yida-workflow/scripts/task.js cancel <agentUuid>
```

---

## 文件结构

```
yida-workflow/
├── SKILL.md                # 本文档
└── scripts/
    ├── process.js          # 流程实例管理脚本
    └── task.js             # 任务审批与代理脚本

项目根目录/
├── config.json             # 全局配置
├── config.local.json       # 本地私密配置（serverAuth）
└── .cache/
    └── yida-state.json     # 服务端 token 缓存
```

---

## 与其他技能配合

1. **前置技能**：调用本技能前，必须先调用 `yida-auth` 的 `server-auth.js` 获取 access_token

2. **发起流程** → 使用 `process.js start` 发起流程实例

3. **查询流程** → 使用 `process.js get/list/list-ids` 查询流程状态

4. **审批任务** → 使用 `task.js approve/reject/redirect` 处理待办任务

5. **设置代理** → 使用 `task.js create/update/cancel` 管理代理关系

---

## 常见问题

**Q：如何查看当前有哪些待办任务？**
使用 `task.js todo <userId>` 查询当前用户的待办任务列表。

**Q：流程发起后如何获取流程实例 ID？**
`process.js start` 命令的返回结果中包含 `processInstanceId`。

**Q：如何批量查询多个流程实例？**
使用 `process.js list` 命令分页查询，通过 `--page` 和 `--page-size` 控制分页。

**Q：终止流程和删除流程模板有什么区别？**
- 终止流程：停止正在运行的流程实例
- 删除流程模板：删除整个流程模板（可选是否清理运行中任务）

**Q：代理任务是什么？**
代理任务允许用户委托他人代为处理审批任务，适用于出差、休假等场景。

**Q：如何取消代理关系？**
使用 `task.js cancel <agentUuid>` 撤销代理授权。

---

## 注意事项

- **依赖服务端 API**：本技能所有命令都需要先调用 `yida-auth` 的 `server-auth.js` 获取 access_token
- **权限要求**：执行审批操作的用户必须有相应的审批权限
- **流程实例删除**：当前暂不支持删除流程实例（返回 `unsupported`），只能终止流程
- **代理关系**：创建代理关系时，代理人必须在同一组织内
- **审批操作**：同意/拒绝/转交操作需要提供正确的 `taskId` 和 `processInstanceId`
