---
name: yida-data
description: 宜搭数据操作技能，整合表单 Schema 获取、表单业务数据 CRUD 和附件处理能力，提供完整的数据管理功能。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-data
  version: 2.0.0
  tags:
    - yida
    - data
    - schema
    - records
    - attachments
    - openapi
---

# 宜搭数据操作技能

## 概述

本技能整合了宜搭平台的所有数据操作能力：

- **获取表单 Schema**：通过 getFormSchema 接口获取表单的完整 Schema 结构
- **表单业务数据操作**：通过官方服务端 API 对表单实例执行 CRUD 操作
- **附件处理**：调用官方临时地址接口，将附件 fileUrl 转成可下载的临时链接

> 💡 **数据生命周期管理**：从 Schema 获取到数据操作再到附件处理，提供完整的数据管理能力。

## 何时使用

当以下场景发生时使用此技能：

### 获取表单 Schema
- 需要分析已有表单的字段定义和组件配置
- 需要确认字段 ID（fieldId）用于编码
- 需要查看表单结构以便进行字段修改

### 表单业务数据操作
- 需要新增、查询、更新或删除表单实例数据
- 需要按条件查询或分页查询表单数据
- 需要实现数据的批量导入导出

### 附件处理
- 需要将表单中的附件 fileUrl 转成可下载的临时链接
- 需要在自定义页面中展示附件

---

## 前置条件

### get-schema.js
- Node.js
- 项目根目录存在 `.cache/cookies.json`（设计器登录态）

### records.js 和 attachments.js
- Node.js
- 需要先调用 `yida-auth` 的 `server-auth.js` 获取 access_token
- 在 `config.local.json`、`config.json` 或环境变量中提供：
  - `appKey`
  - `appSecret`
  - `systemToken`
  - `userId`

---

## 使用方式

### 1. 获取表单 Schema

```bash
node .claude/skills/yida-data/scripts/get-schema.js <appType> <formUuid>
```

**参数说明**：
- `<appType>`（必填）：应用 ID，如 `APP_XXX`
- `<formUuid>`（必填）：表单 UUID，如 `FORM-XXX`

**示例**：
```bash
node .claude/skills/yida-data/scripts/get-schema.js APP_XXX FORM-XXX
```

**输出**：完整的表单 Schema JSON（包含 `pages` 数组），输出到 stdout：
```json
{
  "success": true,
  "content": {
    "pages": [...],
    "componentsMap": {...}
  }
}
```

**调用流程**：
1. 读取项目根目录的 `.cache/cookies.json` 获取登录态；若不存在则自动调用 `yida-auth` 触发扫码登录
2. 调用 `getFormSchema` 接口获取表单 Schema
3. 根据响应体 `errorCode` 自动处理异常

---

### 2. 表单业务数据操作

#### 新增表单实例

```bash
node .claude/skills/yida-data/scripts/records.js create <appType> <formUuid> '<json>'
```

**示例**：
```bash
node .claude/skills/yida-data/scripts/records.js create APP_XXX FORM-XXX '{"textField_xxx":"张三","numberField_yyy":25}'
```

支持将 JSON 写到文件后通过 `@path/to/file.json` 传入。

#### 查询单条表单实例

```bash
node .claude/skills/yida-data/scripts/records.js get <formInstanceId> --app-type <appType> --form-uuid <formUuid>
```

#### 分页查询表单实例列表

```bash
node .claude/skills/yida-data/scripts/records.js list <appType> <formUuid> --filters '<json>' --page 1 --page-size 20
```

**参数说明**：
- `--filters`（可选）：查询条件，JSON 格式
- `--page`（可选）：页码，默认 1
- `--page-size`（可选）：每页条数，默认 10

**示例**：
```bash
node .claude/skills/yida-data/scripts/records.js list APP_XXX FORM-XXX --filters '[{"key":"textField_xxx","value":"张三","type":"TEXT"}]' --page 1 --page-size 20
```

#### 更新表单实例

```bash
node .claude/skills/yida-data/scripts/records.js update <appType> <formUuid> <formInstanceId> '<json>'
```

#### 按条件新增或更新表单实例（upsert）

```bash
node .claude/skills/yida-data/scripts/records.js upsert <appType> <formUuid> '<json>' --search-condition '<json>'
```

**示例**：
```bash
node .claude/skills/yida-data/scripts/records.js upsert APP_XXX FORM-XXX '{"textField_xxx":"张三","numberField_yyy":26}' --search-condition '{"textField_xxx":"张三"}'
```

#### 删除表单实例

```bash
node .claude/skills/yida-data/scripts/records.js delete <formInstanceId> --app-type <appType> --form-uuid <formUuid>
```

**可选参数**：
- `--asynchronous-execution true|false`：是否异步执行
- `--execute-expression true|false`：是否执行业务关联

---

### 3. 附件处理

```bash
node .claude/skills/yida-data/scripts/attachments.js <fileUrl>
```

**参数说明**：
- `<fileUrl>`（必填）：附件的 fileUrl（从表单数据中获取）

**示例**：
```bash
node .claude/skills/yida-data/scripts/attachments.js "https://abcd.aliwork.com/..."
```

**输出**：可下载的临时链接（JSON 格式）：
```json
{
  "success": true,
  "tempUrl": "https://...",
  "expiresIn": 3600
}
```

---

## 查询条件格式（records list）

`--filters` 参数是一个 JSON 数组，每个元素描述一个查询条件：

```json
[
  {
    "key": "textField_xxx",
    "value": "张三",
    "type": "TEXT",
    "operator": "eq"
  }
]
```

**字段说明**：

| 字段 | 说明 | 可选值 |
| --- | --- | --- |
| `key` | 字段 ID | — |
| `value` | 查询值 | — |
| `type` | 字段类型 | `TEXT`, `NUMBER`, `DATE`, `SELECT` 等 |
| `operator` | 操作符 | `eq`（等于）、`like`（包含）、`gt`（大于）等 |

---

## 文件结构

```
yida-data/
├── SKILL.md                # 本文档
└── scripts/
    ├── get-schema.js       # 获取表单 Schema 脚本
    ├── records.js          # 表单业务数据操作脚本
    └── attachments.js      # 附件处理脚本

项目根目录/
├── config.json             # 全局配置
├── config.local.json       # 本地私密配置（serverAuth）
└── .cache/
    ├── cookies.json        # 设计器登录态缓存
    └── yida-state.json     # 服务端 token 缓存
```

---

## 与其他技能配合

1. **前置技能**：
   - `get-schema.js` 需要 `yida-auth` 的设计器登录态
   - `records.js` 和 `attachments.js` 需要 `yida-auth` 的服务端 API 鉴权

2. **获取 Schema** → 使用 `get-schema.js` 查看字段 ID

3. **操作数据** → 使用 `records.js` 进行 CRUD 操作

4. **处理附件** → 使用 `attachments.js` 获取临时链接

5. **更新表单** → 如需修改字段，使用 `yida-resources` 的 `create-form-page.js update` 模式

---

## 常见问题

**Q：get-schema 提示登录失效？**
调用 `yida-auth` 的 `logout.py` 清空 Cookie，然后重新运行会自动触发扫码登录。

**Q：records 操作提示 token 无效？**
调用 `yida-auth` 的 `server-auth.js` 刷新 access_token。

**Q：如何查看表单中有哪些字段？**
使用 `get-schema.js` 获取完整 Schema，从中读取各字段的 `fieldId` 和 `label`。

**Q：附件临时链接有效期多久？**
临时链接通常有效期为 1 小时，具体以返回的 `expiresIn` 为准。

**Q：如何批量导入数据？**
编写脚本循环调用 `records.js create`，或使用 upsert 模式避免重复。

---

## 注意事项

- **临时文件写在当前工程根目录的 .cache 文件夹中**
- `records.js` 依赖服务端 API，需要先配置 `appKey`、`appSecret` 等
- 查询条件中的字段类型（`type`）需与实际字段类型一致
- 附件临时链接有时效性，不宜长期存储
- 删除操作不可恢复，请谨慎使用
