# 通过 Open Code / ClaudeCode 等 AI 工具 + 宜搭快速生成应用

> 非常稳定、支持数据存储、生成后可二次加工 🚀

## 快速开始

```bash
# 1.克隆仓库

  git clone https://github.com/openyida/openyida.git

# 2. 安装 skills（会同步 yida-skills、安装发布依赖并执行环境体检）
  ./install-skills.sh

# Windows PowerShell
# Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
# .\install-skills.ps1

# 3. 如需单独体检环境
# python3 scripts/yida_doctor.py

# 4. 使用代码编辑器打开项目，打开 AI Coding 工具，输入：执行安装脚本，等待 Skills 安装完成
# 3. 一句话生成应用：帮我搭建一个生日祝福小游戏应用
# 4. 根据需求文档生成应用：帮我搭建个人薪资计算器应用

```

> **Windows 用户**：请使用 PowerShell 执行安装脚本：
> ```powershell
> # 如提示执行策略限制，先运行以下命令（仅当前会话生效）
> Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
> .\install-skills.ps1
> ```

安装脚本现在会：

1. 同步 `openyida/yida-skills`
2. 复制 `yida-*` skills 到项目 `.claude/skills`
3. 自动执行 `npm install`（`yida-publish-page`）
4. 执行 `scripts/yida_doctor.py` 做环境体检

如果你要调用宜搭官方服务端 API，建议把敏感的 `serverAuth` 放到**不入库**的 `config.local.json`（可从 `config.local.example.json` 复制）或环境变量中，再执行：

```bash
cp config.local.example.json config.local.json
node .claude/skills/yida-server-auth/scripts/server-auth.js
```

该命令会把 token 元数据写到项目根目录的 `.cache/yida-state.json`。

`config.json` 只保留公开基础配置，如 `loginUrl`、`defaultBaseUrl`；`appSecret`、`systemToken` 等敏感字段不要再提交到版本库。

如果需要对已安装的 Yida skills 做项目级定制，请改 `skill-overrides/`，不要直接修改 `.claude/skills` 或 `.cache/yida-skills/skills`。

如需做一轮只读回归验证，可执行：

```bash
python3 scripts/yida_skill_regression.py
```

它会优先复用 `.cache/*-schema.json`、`.cache/cookies.json` 和 `config.local.json`，跑一组不会写线上数据的 live checks，并把权限/配置问题标记为告警。

在此基础上，当前还支持：

```bash
node .claude/skills/yida-form-records/scripts/records.js list <appType> <formUuid>
node .claude/skills/yida-attachments/scripts/attachments.js temporary-url <appType> <fileUrl>
node .claude/skills/yida-process/scripts/process.js list <appType> <formUuid>
node .claude/skills/yida-task/scripts/task.js list --page 1 --page-size 20
node .claude/skills/yida-task/scripts/task.js todo <actionerUserId> --max-results 20
node .claude/skills/yida-task/scripts/task.js approve <processInstanceId> <taskId> --actioner-user-id <id>
```


## 依赖环境

| 依赖 | 版本要求 | 用途 |
|------|----------|------|
| Node.js | ≥ 16 | yida-publish、yida-create-* 系列脚本 |
| Python | ≥ 3.8 | yida-login、yida-logout |
| Playwright | latest | 登录态管理 |

可以单独运行：

```bash
python3 scripts/yida_doctor.py
```

---

## DEMO 展示

### 💰 小工具 - 个人薪资计算器

![薪资计算器](https://gw.alicdn.com/imgextra/i2/O1CN017TeJuE1reVH2Dj7b7_!!6000000005656-2-tps-5114-2468.png)

---

### 🌐  Landing Page - 智联协同

企业级产品介绍页，一句话生成完整 Landing Page。

![智联协同](https://gw.alicdn.com/imgextra/i1/O1CN01EZtvfs1cxXV00UaXi_!!6000000003667-2-tps-5118-2470.png)

---

### 🏮 运营场景 - 看图猜灯谜

AI 生成灯谜图片，用户猜答案，猜错了有 AI 幽默提示。

![看图猜灯谜-2](https://img.alicdn.com/imgextra/i3/O1CN01dCoscP25jSAtAB9o3_!!6000000007562-2-tps-2144-1156.png)

---

## 常用问法
1. 帮我搭建一个 xxx 应用
2. 根据需求文档生成应用
3. 帮我创建一个 xxx 表单页面
4. 帮我给 xxx 页面添加一个 xxx 字段，字段名称：字段类型 xxx
5. 帮我给 xxx 页面 xxx 字段改为必填
6. 帮我发布 xxx 页面
7. 重新登录
8. 退出登录
9. 获取官方 API access_token
10. 帮我新增一条表单数据
11. 帮我查询某个表单的记录列表
12. 帮我把附件 fileUrl 转成临时下载地址
13. 帮我发起一个宜搭流程
14. 帮我查询流程实例
15. 帮我管理宜搭代理任务

## License

[MIT](./LICENSE) © 2026 天晟
