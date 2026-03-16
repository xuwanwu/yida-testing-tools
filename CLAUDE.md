# 宜搭 AI 应用开发指南

本项目通过 AI Coding 工具（Claude/OpenCode 等)+ 宜搭低代码平台，实现一句话生成完整应用。

---

## 项目结构

```
项目根目录/
├── CLAUDE.md                    # 本文档
├── README_zh.md                 # 项目说明
├── config.json                  # 公共配置（loginUrl、defaultBaseUrl）
├── config.local.json            # 本地私密配置（serverAuth，Git 忽略）
├── .cache/
│   ├── cookies.json             # 登录态缓存（运行时自动生成）
│   └── <项目名>-schema.json     # 表单 Schema ID 缓存（运行时生成)
├── pages/
│   ├── src/<项目名>.js          # 自定义页面 JSX 源码
│   └── dist/<项目名>.js         # 编译后产物（自动生成）
├── prd/
│   └── <项目名>.md              # 需求文档（含应用配置、字段设计）
└── .claude/
    └── skills/                  # AI 技能目录（各子技能）
```

> - `config.json` 只保留公开配置;`appSecret`、`systemToken` 等敏感字段应放到 `config.local.json` 或环境变量中。 `config.local.json` 可从 `config.local.example.json` 复制生成。
> 如需保留项目级 skill 定制,请改 `skill-overrides/`；安装器会在同步上游 skills 后自动覆盖到 `.claude/skills`。

---

## 完整开发流程

```
创建应用（yida-resources）
    ↓
需求分析 → 创建 prd 文档（prd/<项目名>.md）
    ↓
创建自定义页面（yida-resources）
    ↓
（按需)创建表单（yida-resources）→ 更新 prd 文档和 .cache/<项目名>-schema.json
    ↓
编写自定义页面代码（pages/src/<项目名>.js）
    ↓
发布代码（yida-publish)
    ↓
输出访问链接并用系统浏览器打开
```

> **登录态说明**：所有脚本会自动读取项目根目录的 `.cache/cookies.json`， 鶏首次运行或 Cookie 失效时，脚本会自动打开浏览器引导扫码登录。

> **服务端鉴权说明**：如果要调用官方服务端 API,应优先读取 `config.local.json` 或环境变量中的 `serverAuth` 配置，并将 token 元数据写入 `.cache/yida-state.json`。

---

## 技能速查

| 技能 | 调用命令 | 用途 |
|---------|---------|------|
| **yida-auth** | `python3 .claude/skills/yida-auth/scripts/login.py` | 登录态管理（自动触发） |
| `node .claude/skills/yida-auth/scripts/server-auth.js` | 服务端 API 鉴权（需要先调用) |
| `node .claude/skills/yida-auth/scripts/logout.py` | 退出登录 |
| **yida-resources** | `node .claude/skills/yida-resources/scripts/create-app.js "<应用名称>"` | 创建应用 |
| `node .claude/skills/yida-resources/scripts/create-page.js <appType> "<页面名称>"` | 创建自定义页面，获取 pageId |
| `node .claude/skills/yida-resources/scripts/create-form-page.js create <appType> "<表单名称>" <字段JSON>` | 创建/更新表单页面 |

| `node .claude/skills/yida-resources/scripts/create-form-page.js update <appType> <formUuid> '<修改JSON>' | 更新已有表单 |
| `node .claude/skills/yida-resources/scripts/create-form-page.js create <appType> <formUuid> fields.json` | 从 JSON 文件读取字段定义（支持 `@path/to/file.json` 传入） |
| **yida-data** | `node .claude/skills/yida-data/scripts/get-schema.js <appType> <formUuid>` | 获取表单 Schema
    `node .claude/skills/yida-data/scripts/records.js create <appType> <formUuid> '<数据JSON>'` | 新增表单实例
    `node .claude/skills/yida-data/scripts/records.js get <formInstanceId> --app-type <appType> --form-uuid <formUuid>` | 查询单个表单实例
    `node .claude/skills/yida-data/scripts/records.js list <appType> <formUuid> --filters '<查询条件JSON>' --page <页码> --page-size <每页条数>` | 分页查询表单实例
    `node .claude/skills/yida-data/scripts/records.js update <appType> <formUuid> <formInstanceId> '<更新数据JSON>'`    更新表单实例
    `node .claude/skills/yida-data/scripts/records.js upsert <appType> <formUuid> '<数据JSON>' --search-condition <查询条件JSON>` | 按条件新增或更新
    `node .claude/skills/yida-data/scripts/records.js delete <formInstanceId> --app-type <appType> --form-uuid <formUuid>` | 删除表单实例
    `node .claude/skills/yida-data/scripts/attachments.js <fileUrl>` | 获取附件临时下载链接
            **yida-workflow** | `node .claude/skills/yida-workflow/scripts/process.js start <appType> <formUuid> '<数据JSON>'` | 发起流程实例
    `node .claude/skills/yida-workflow/scripts/process.js get <processInstanceId> --app-type <appType> --form-uuid <formUuid>`    查询单个流程实例
    `node .claude/skills/yida-workflow/scripts/process.js list <appType> <formUuid> --page <页码> --page-size <每页条数>`    分页查询流程实例
    `node .claude/skills/yida-workflow/scripts/process.js list-ids <appType> <formUuid> --page <页码> --page-size <每页条数>`    按条件查询流程实例 ID
    `node .claude/skills/yida-workflow/scripts/process.js terminate <processInstanceId> --operating-user-id <用户ID> --remark "撤销原因"`    终止流程实例
    `node .claude/skills/yida-workflow/scripts/process.js delete-template <processCode> --clean-running-task`    删除流程模板
            **yida-page-config** | `node .claude/skills/yida-page-config/scripts/verify-short-url.js <appType> <formUuid> <url>` | 验证公开访问/分享 URL 是否可用
    `node .claude/skills/yida-page-config/scripts/save-share-config.js <appType> <formUuid> <url> <isOpen> [openAuth]` | 保存公开访问/分享配置
    `node .claude/skills/yida-page-config/scripts/get-page-config.js <appType> <formUuid>` | 查询页面配置
    `node .claude/skills/yida-page-config/scripts/update-form-config.js <appType> <formUuid> <isRenderNav> <title>` | 更新表单配置（隐藏导航等）
            **yida-advanced** | `node .claude/skills/yida-advanced/scripts/connector.js capabilities` | 查看能力边界
    `node .claude/skills/yida-advanced/scripts/connector.js preview-sync <源参数...> <目标参数>`                预览同步
    `node .claude/skills/yida-advanced/scripts/connector.js run-sync <源参数...> <目标参数>`                执行同步
    `node .claude/skills/yida-advanced/scripts/connector.js create "<名称>"` | 创建连接器（浏览器-only）
    `node .claude/skills/yida-advanced/scripts/remote-api.js capabilities` | 查看能力边界
    `node .claude/skills/yida-advanced/scripts/remote-api.js create "<名称>"` | 创建数据源（浏览器-only）
    `node .claude/skills/yida-advanced/scripts/report.js capabilities` | 查看能力边界（unsupported)
    `node .claude/skills/yida-advanced/scripts/component.js capabilities` | 查看能力边界（unsupported)
    `node .claude/skills/yida-advanced/scripts/page-settings.js inspect <appType> <formUuid>`                读取页面设置
    `node .claude/skills/yida-advanced/scripts/page-settings.js update <appType> <formUuid>`                更新页面设置

## 表单字段类型速查

| 类型 | 说明 |
|------|------|
| `TextField` | 单行文本 |
| `TextareaField` | 多行文本 |
| `NumberField` | 数字 |
| `RadioField` | 单选 |
| `SelectField` | 下拉单选 |
| `CheckboxField` | 多选 |
| `MultiSelectField` | 下拉多选 |
| `DateField` | 日期 |
| `CascadeDateField` | 级联日期（范围） |
| `EmployeeField` | 成员选择 |
| `DepartmentSelectField` | 部门选择 |
| `AddressField` | 地址 |
| `AttachmentField` | 附件上传 |
| `ImageField` | 图片上传 |
| `TableField` | 表格（子表) |
| `AssociationFormField` | 关联表单 |
| `SerialNumberField` | 流水号 |
| `RateField` | 评分 |
| `CountrySelectField` | 国家选择 |

