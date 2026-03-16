---
name: yida-resources
description: 宜搭资源创建技能，整合应用创建、自定义页面创建和表单页面创建/更新能力，支持完整的资源生命周期管理。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-resources
  version: 2.0.0
  tags:
    - yida
    - low-code
    - resources
    - app
    - page
    - form
---

# 宜搭资源创建技能

## 概述

本技能整合了宜搭平台的所有资源创建能力：

- **创建应用**：通过 registerApp 接口快速创建宜搭应用
- **创建自定义页面**：通过 saveFormSchemaInfo 接口创建自定义展示页面
- **创建/更新表单页面**：支持创建新表单和更新已有表单，包含 19 种字段类型

> 💡 **统一入口**：所有资源创建操作统一在此技能中管理，提供一致的使用体验。

## 何时使用

当以下场景发生时使用此技能：

### 创建应用
- 需要从零开始搭建一个宜搭应用
- 需要获取新的 appType 用于后续开发

### 创建自定义页面
- 已有应用，需要创建自定义展示页面
- 需要获取 pageId 用于部署自定义代码

### 创建/更新表单页面
- 需要在应用中创建数据收集表单（如报名表、调查表）
- 需要创建带有字段的表单页面来存储数据
- 需要更新已有表单的字段（增删改）

---

## 使用方式

### 1. 创建应用

```bash
node .claude/skills/yida-resources/scripts/create-app.js "<应用名称>" "[描述]"
```

**参数说明**：
- `<应用名称>`（必填）：应用名称
- `[描述]`（可选）：应用描述

**示例**：
```bash
node .claude/skills/yida-resources/scripts/create-app.js "生日祝福小游戏" "一个温馨的生日祝福应用"
```

**输出**：JSON 格式结果输出到 stdout：
```json
{
  "success": true,
  "appType": "APP_XXXXXX",
  "appName": "生日祝福小游戏",
  "corpId": "dingxxxxxxxxxxxxxxxx",
  "baseUrl": "https://abcd.aliwork.com",
  "url": "https://abcd.aliwork.com/APP_XXXXXX/workbench"
}
```

**调用流程**：
1. 读取项目根目录的 `.cache/cookies.json` 获取登录态；若不存在则自动调用 `yida-auth` 触发扫码登录
2. 调用 `registerApp` 接口创建应用
3. 根据响应体 `errorCode` 自动处理异常（详见 `yida-auth` 技能文档）
4. 返回 `appType` 等信息

**将 appType 记录到 prd 文档**：
```markdown
## 应用配置

| 配置项 | 值 |
| --- | --- |
| appType | APP_XXXXXX |
| corpId | dingXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX |
| baseUrl | https://ding.aliwork.com |
```

---

### 2. 创建自定义页面

```bash
node .claude/skills/yida-resources/scripts/create-page.js <appType> "<页面名称>"
```

**参数说明**：
- `<appType>`（必填）：应用 ID，如 `APP_XXX`
- `<页面名称>`（必填）：页面名称

**示例**：
```bash
node .claude/skills/yida-resources/scripts/create-page.js APP_XXX "首页"
```

**输出**：JSON 格式结果输出到 stdout：
```json
{
  "success": true,
  "formUuid": "FORM-XXXXXX",
  "formTitle": "首页",
  "appType": "APP_XXX",
  "url": "https://abcd.aliwork.com/APP_XXX/custom/FORM-XXXXXX"
}
```

**调用流程**：
1. 读取项目根目录的 `.cache/cookies.json` 获取登录态；若不存在则自动调用 `yida-auth` 触发扫码登录
2. 调用 `saveFormSchemaInfo` 接口创建空白页面
3. 根据响应体 `errorCode` 自动处理异常
4. 返回 `formUuid`（pageId）等信息

**将 pageId 记录到 prd 文档**：
```markdown
### 首页（自定义页面）

展示用户信息列表，支持搜索和分页。
```

---

### 3. 创建/更新表单页面

#### create 模式（创建新表单）

```bash
node .claude/skills/yida-resources/scripts/create-form-page.js create <appType> <formTitle> <fieldsJsonOrFile>
```

**参数说明**：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `appType` | 是 | 应用 ID，如 `APP_XXX` |
| `formTitle` | 是 | 表单名称 |
| `fieldsJsonOrFile` | 是 | 字段定义，支持 JSON 字符串（以 `[` 开头）或 JSON 文件路径 |

**示例**：
```bash
node .claude/skills/yida-resources/scripts/create-form-page.js create "APP_XXX" "用户信息表" '[{"type":"TextField","label":"姓名","required":true},{"type":"SelectField","label":"部门","options":["技术部","产品部"]}]'
```

**输出**：
```json
{
  "success": true,
  "formUuid": "FORM-XXX",
  "formTitle": "用户信息表",
  "appType": "APP_XXX",
  "fieldCount": 2,
  "url": "https://abcd.aliwork.com/APP_XXX/submission/FORM-XXX"
}
```

#### update 模式（更新已有表单）

```bash
node .claude/skills/yida-resources/scripts/create-form-page.js update <appType> <formUuid> <changesJsonOrFile>
```

**参数说明**：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `appType` | 是 | 应用 ID，如 `APP_XXX` |
| `formUuid` | 是 | 表单页面的唯一标识，如 `FORM-XXX` |
| `changesJsonOrFile` | 是 | 修改定义，支持 JSON 字符串或 JSON 文件路径 |

**示例**：
```bash
node .claude/skills/yida-resources/scripts/create-form-page.js update "APP_XXX" "FORM-YYY" '[{"action":"add","field":{"type":"TextField","label":"备注"}},{"action":"update","label":"年龄","changes":{"required":true}}]'
```

---

## 字段定义 JSON 格式（create 模式）

字段定义是一个 JSON 数组，每个元素描述一个字段。**推荐使用简洁格式**：

```json
[
  { "type": "TextField", "label": "姓名", "required": true },
  { "type": "SelectField", "label": "部门", "options": ["技术部", "产品部", "设计部"] },
  { "type": "DateField", "label": "入职日期" }
]
```

### 字段属性

| 属性 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `type` | String | 是 | 字段类型（见下方支持的字段类型） |
| `label` | String | 是 | 字段标签 |
| `required` | Boolean | 否 | 是否必填，**默认 `false`** |
| `placeholder` | String | 否 | 占位提示文本 |
| `behavior` | String | 否 | 字段行为，`NORMAL`（默认）/ `READONLY` / `HIDDEN` |
| `visibility` | String[] | 否 | 显示端，`["PC", "MOBILE"]`（默认） |
| `options` | String[] | 条件必填 | 选项列表，选项类字段必填 |
| `multiple` | Boolean | 否 | 是否多选（部分字段可用） |
| `children` | Object[] | 条件必填 | 子字段列表，`TableField` 必填 |
| `associationForm` | Object | 条件必填 | 关联表单配置，`AssociationFormField` 必填 |

### 支持的字段类型

| 字段类型 | 说明 | 特殊属性 |
| --- | --- | --- |
| `TextField` | 单行文本 | — |
| `TextareaField` | 多行文本 | — |
| `NumberField` | 数字 | `precision`（小数位）、`innerAfter`（单位） |
| `RadioField` | 单选 | `options` |
| `CheckboxField` | 多选 | `options` |
| `SelectField` | 下拉单选 | `options` |
| `MultiSelectField` | 下拉多选 | `options` |
| `DateField` | 日期 | `format`（如 `"YYYY-MM-DD"`） |
| `CascadeDateField` | 级联日期（范围） | `format` |
| `EmployeeField` | 成员选择 | `multiple` |
| `DepartmentSelectField` | 部门选择 | `multiple` |
| `AddressField` | 地址 | — |
| `AttachmentField` | 附件上传 | — |
| `ImageField` | 图片上传 | — |
| `TableField` | 子表格 | `children` |
| `AssociationFormField` | 关联表单 | `associationForm` |
| `SerialNumberField` | 流水号 | `serialNumberRule` |
| `RateField` | 评分 | `count`（星级数） |
| `CountrySelectField` | 国家选择 | `multiple` |

---

## 修改定义 JSON 格式（update 模式）

修改定义是一个 JSON 数组，每个元素描述一条修改操作：

```json
[
  { "action": "add", "field": { "type": "TextField", "label": "姓名", "required": true } },
  { "action": "add", "field": { "type": "SelectField", "label": "部门" }, "after": "姓名" },
  { "action": "delete", "label": "备注" },
  { "action": "update", "label": "年龄", "changes": { "required": true, "placeholder": "请输入年龄" } }
]
```

### 操作类型

| 操作 | 必填属性 | 说明 |
| --- | --- | --- |
| `add` | `field.type`, `field.label` | 新增字段，可选 `after`/`before` 指定位置 |
| `delete` | `label` | 删除指定标签的字段 |
| `update` | `label`, `changes` | 修改指定标签字段的属性 |

### update 的 changes 支持的属性

- `label` - 修改字段标签
- `required` - 修改是否必填
- `placeholder` - 修改占位提示
- `options` - 修改选项列表（选项类字段）
- `multiple` - 修改是否多选
- `behavior` - 修改字段行为
- `visibility` - 修改显示端
- `innerAfter` - 修改数字字段单位（仅 `NumberField`）

---

## 前置依赖

- Node.js
- 项目根目录存在 `.cache/cookies.json`（首次运行会自动触发扫码登录）

---

## 文件结构

```
yida-resources/
├── SKILL.md                    # 本文档
└── scripts/
    ├── create-app.js           # 创建应用脚本
    ├── create-page.js          # 创建自定义页面脚本
    └── create-form-page.js     # 创建/更新表单页面脚本

项目根目录/
├── config.json                 # 全局配置
└── .cache/
    └── cookies.json            # 登录态缓存
```

---

## 与其他技能配合

1. **前置技能**：调用本技能前，确保已通过 `yida-auth` 获取登录态
2. **创建应用** → 使用 `create-app.js` 获取 `appType`
3. **创建页面** → 使用 `create-page.js` 获取 `formUuid`
4. **创建表单** → 使用 `create-form-page.js` 获取 `formUuid` 和字段 ID
5. **记录配置** → 将 `appType`、`formUuid` 写入 prd 文档
6. **编写代码** → 使用 `yida-custom-page` 技能编写页面代码
7. **部署页面** → 使用 `yida-publish` 技能发布代码

---

## 常见问题

**Q：创建应用时提示 corpId 不匹配？**
询问用户是否在当前组织创建新应用。如需切换组织，请先调用 `yida-auth` 的 logout.py 退出登录。

**Q：如何查看已有表单的字段 ID？**
使用 `yida-data` 技能的 `get-schema.js` 获取表单 Schema，从中读取各字段的 `fieldId`。

**Q：update 模式中如何定位字段？**
字段匹配基于中文标签（`label.zh_CN`），确保标签名称准确。

**Q：创建表单后如何设置字段默认值？**
部分字段（如 EmployeeField）的默认值需要在创建后通过直接修改 Schema 实现，详见原始技能文档。

---

## 注意事项

- **临时文件写在当前工程根目录的 .cache 文件夹中**
- update 模式中，修改定义 JSON 的操作按顺序执行，注意操作间的依赖关系
- 字段匹配基于中文标签，确保标签名称准确
- 新增字段时会自动更新 `componentsMap`，无需手动处理
- 建议在重要修改前先通过 `yida-data` 查看当前 Schema 结构
