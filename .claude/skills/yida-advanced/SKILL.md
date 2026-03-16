---
name: yida-advanced
description: 宜搭高级功能技能，整合连接器、远程 API、报表、自定义组件和页面设置等高级/实验性功能，提供扩展能力与边界说明。
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-advanced
  version: 2.0.0
  tags:
    - yida
    - advanced
    - connector
    - remote-api
    - report
    - component
    - page-settings
    - experimental
---

# 宜搭高级功能技能

## 概述

本技能整合了宜搭平台的**高级/实验性功能**：

- **连接器**：API 级表单到表单同步能力，以及官方设计器连接器的边界说明
- **远程 API**：远程 API 配置域的能力边界和后续自动化入口
- **报表**：报表自动化边界声明
- **自定义组件**：组件生命周期自动化边界声明
- **页面设置**：页面稳定设置的读取与更新

> ⚠️ **实验性功能**：本技能中的部分功能仍在开发中，当前主要用于：
> - 提供能力边界说明
> - 返回结构化 `browser-only` / `unsupported` 状态
> - 明确哪些操作需要通过浏览器手动完成

---

## 功能概览

| 功能 | 状态 | 说明 |
| --- | --- | --- |
| 连接器（表单同步） | ✅ 已实现 | API 级表单到表单同步 |
| 页面设置 | ✅ 已实现 | 读取与更新页面稳定设置 |
| 连接器（设计器编排） | ⚠️ browser-only | 需通过浏览器配置 |
| 远程 API | ⚠️ browser-only | 需通过浏览器配置 |
| 报表 | ❌ unsupported | 当前不支持自动化 |
| 自定义组件 | ❌ unsupported | 当前不支持自动化 |

---

## 使用方式

### 1. 连接器（Connector）

#### API 级表单同步（已实现）

**预览同步**：
```bash
node .claude/skills/yida-advanced/scripts/connector.js preview-sync APP_SRC FORM_SRC FINST_SRC APP_TGT FORM_TGT --field-map '{"target_name":"$source.source_name"}'
```

**执行同步**：
```bash
node .claude/skills/yida-advanced/scripts/connector.js run-sync APP_SRC FORM_SRC FINST_SRC APP_TGT FORM_TGT --field-map '{"target_name":"$source.source_name"}'
```

**Upsert 模式同步**：
```bash
node .claude/skills/yida-advanced/scripts/connector.js run-sync APP_SRC FORM_SRC FINST_SRC APP_TGT FORM_TGT --field-map '{"target_name":"$source.source_name"}' --mode upsert --target-search-condition '{"target_key":"$record.formInstanceId"}'
```

**查看能力**：
```bash
node .claude/skills/yida-advanced/scripts/connector.js capabilities
```

#### 模板语法

`--field-map` 和 `--target-search-condition` 支持两种动态取值：

- `$source.<fieldId>`：从源表单 `formData` 取值
- `$record.<property>`：从源记录顶层字段取值，例如 `$record.formInstanceId`

其他字符串或 JSON 值会按字面量保留。

#### 设计器连接器编排（browser-only）

```bash
node .claude/skills/yida-advanced/scripts/connector.js create "审批后发消息"
```

**输出**：
```json
{
  "mode": "browser-only",
  "message": "设计器连接器编排需要通过浏览器配置",
  "url": "https://..."
}
```

---

### 2. 远程 API（Remote API）

#### 查看能力

```bash
node .claude/skills/yida-advanced/scripts/remote-api.js capabilities
```

**输出**：
```json
{
  "mode": "browser-only",
  "capabilities": [...],
  "message": "远程 API 配置需要通过浏览器完成"
}
```

#### 创建数据源（browser-only）

```bash
node .claude/skills/yida-advanced/scripts/remote-api.js create "用户中心数据源"
```

**输出**：
```json
{
  "mode": "browser-only",
  "message": "远程 API 数据源创建需要通过浏览器配置"
}
```

---

### 3. 报表（Report）

#### 查看能力

```bash
node .claude/skills/yida-advanced/scripts/report.js capabilities
```

**输出**：
```json
{
  "mode": "unsupported",
  "message": "报表自动化当前不支持"
}
```

---

### 4. 自定义组件（Component）

#### 查看能力

```bash
node .claude/skills/yida-advanced/scripts/component.js capabilities
```

**输出**：
```json
{
  "mode": "unsupported",
  "message": "自定义组件生命周期自动化当前不支持"
}
```

---

### 5. 页面设置（Page Settings）

#### 读取页面设置

```bash
node .claude/skills/yida-advanced/scripts/page-settings.js inspect <appType> <formUuid>
```

**示例**：
```bash
node .claude/skills/yida-advanced/scripts/page-settings.js inspect APP_XXX FORM-XXX
```

**输出**：
```json
{
  "success": true,
  "settings": {
    "showTitle": true,
    "backgroundColor": "#FFFFFF",
    "contentBackgroundColor": "#F5F5F5",
    "contentPadding": 16,
    "miniResource": 0
  }
}
```

#### 更新页面设置

```bash
node .claude/skills/yida-advanced/scripts/page-settings.js update <appType> <formUuid> '<settingsJson>'
```

**示例**：
```bash
node .claude/skills/yida-advanced/scripts/page-settings.js update APP_XXX FORM-XXX '{"showTitle":false,"backgroundColor":"#E8F4FF"}'
```

**支持更新的属性**：
- `showTitle` - 是否显示标题
- `backgroundColor` - 页面背景色
- `contentBackgroundColor` - 内容背景色
- `contentPadding` - 内容边距
- `miniResource` - MINI_RESOURCE 配置

---

## 状态说明

### browser-only

表示该功能需要通过浏览器手动完成，当前脚本仅提供：
- 能力边界说明
- 操作指引
- 相关文档链接

**适用场景**：
- 连接器设计器编排（触发器/条件分支）
- 远程 API 数据源配置
- 复杂的 UI 交互配置

### unsupported

表示该功能当前不支持自动化，原因包括：
- 官方 API 尚未公开
- 功能仍在开发中
- 自动化成本过高

**适用场景**：
- 报表自动化
- 自定义组件生命周期管理

---

## 文件结构

```
yida-advanced/
├── SKILL.md                    # 本文档
└── scripts/
    ├── connector.js            # 连接器脚本
    ├── remote-api.js           # 远程 API 脚本
    ├── report.js               # 报表脚本
    ├── component.js            # 自定义组件脚本
    └── page-settings.js        # 页面设置脚本

项目根目录/
├── config.json                 # 全局配置
└── .cache/
    ├── cookies.json            # 设计器登录态缓存
    └── yida-state.json         # 服务端 token 缓存
```

---

## 与其他技能配合

1. **前置技能**：
   - 连接器同步需要 `yida-auth` 的服务端 API 鉴权
   - 页面设置需要 `yida-auth` 的设计器登录态

2. **数据同步** → 使用 `connector.js run-sync` 实现表单到表单的数据同步

3. **页面配置** → 使用 `page-settings.js` 调整页面的基础展示属性

4. **边界确认** → 使用各脚本的 `capabilities` 命令确认功能支持状态

---

## 常见问题

**Q：为什么有些功能返回 browser-only？**
因为这些功能的自动化成本较高，或官方 API 尚未完全开放，当前需要通过浏览器手动配置。

**Q：如何知道某个功能是否支持自动化？**
使用各脚本的 `capabilities` 命令查看功能支持状态。

**Q：连接器同步和官方设计器连接器有什么区别？**
- **脚本同步**：基于官方表单数据 API 的自动化执行，适合简单的字段映射
- **设计器连接器**：支持触发器、条件分支等复杂逻辑，需通过浏览器配置

**Q：页面设置能修改哪些属性？**
当前支持修改页面的基础展示属性（标题显示、背景色、边距等），不涉及组件布局修改。

**Q：未来会支持报表和组件自动化吗？**
会根据官方 API 开放情况和用户需求逐步支持，当前优先提供边界说明。

---

## 注意事项

- **实验性功能**：本技能中的部分功能仍在开发中，使用时请注意边界说明
- **browser-only 操作**：需要通过浏览器手动完成的功能，脚本仅提供操作指引
- **数据同步**：使用连接器同步前，请确认源表单和目标表单的字段映射关系正确
- **页面设置**：修改页面设置会影响所有访问该页面的用户，请谨慎操作
