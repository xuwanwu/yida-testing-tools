---
name: yida-testing
description: 宜搭页面自动化测试技能，支持多种页面类型的智能测试和性能分析
license: MIT
compatibility:
  - opencode
  - claude-code
metadata:
  audience: developers
  workflow: yida-development
  version: 1.0.0
  tags:
    - yida
    - testing
    - automation
    - playwright
---

# 宜搭页面自动化测试技能

## 概述

本技能提供宜搭页面的自动化测试能力，能够：

- ✅ 自动识别页面类型（表单页/数据页/自定义页/管理页）
- ✅ 执行针对性功能测试
- ✅ 检测性能问题
- ✅ 生成测试报告和截图
- ✅ 提供优化建议

## 何时使用

当以下场景发生时使用此技能：

- 用户需要测试宜搭页面的功能
- 用户需要检测页面性能
- 用户需要排查页面问题
- 用户需要生成测试报告
- 用户想要优化页面加载速度

## 快速开始

### 前置条件

- Python 3.8+
- Playwright 已安装
- 已登录宜搭（Cookie 已保存）

### 安装依赖

```bash
pip install playwright
playwright install chromium
```

### 运行测试

```bash
# 测试指定页面
python3 scripts/smart-test-yida.py "https://wz14g.aliwork.com/APP_XXX/admin/FORM_XXX"

# 测试默认页面
python3 scripts/smart-test-yida.py
```

## 测试能力

### 支持的页面类型

| 页面类型 | URL 特征 | 测试内容 |
|---------|---------|---------|
| 表单提交页 | `/submission/` | 表单字段、提交按钮、验证逻辑 |
| 数据管理页 | `/workbench/` | 数据表格、搜索筛选、分页 |
| 自定义页面 | `/custom/` | 页面内容、交互元素、状态管理 |
| 管理页面 | `/admin/` | 管理面板、操作按钮、数据展示 |
| 表单详情页 | `/formDetail/` | 详情展示、编辑功能 |

### 测试项目

#### 1. 基础功能测试
- Cookie 加载验证
- 页面加载状态
- HTTP 响应检查
- 页面内容渲染

#### 2. 专项功能测试
- **表单页**: 字段数量、提交按钮、输入验证
- **数据页**: 数据表格、搜索筛选、数据加载
- **自定义页**: 组件渲染、交互元素、状态更新
- **管理页**: 操作按钮、面板展示、权限控制

#### 3. 性能测试
- 首次加载时间（目标 < 3s）
- 刷新性能（目标 < 5s）
- 网络请求数量
- 资源加载大小

#### 4. 稳定性测试
- 控制台错误检测
- JavaScript 异常捕获
- 网络请求失败
- 白屏/崩溃检测

## 测试报告

### 报告格式

测试完成后会生成：

1. **JSON 报告** - 详细测试数据
2. **截图** - 全页面截图
3. **分析报告** - Markdown 格式的优化建议

### 查看报告

```bash
# 查看最新测试报告
cat .cache/test-reports/smart-test-*.json | python3 -m json.tool

# 打开 HTML 查看器
open .cache/test-reports/viewer.html

# 查看截图
open .cache/test-reports/screenshot-*.png

# 查看分析报告
cat .cache/test-reports/analysis-*.md
```

## 常见问题排查

### 1. 数据表格未找到

**症状**: 测试报告显示"未找到数据表格"

**可能原因**:
- 使用了自定义组件
- 数据异步加载
- iframe 嵌套
- 虚拟滚动

**解决方案**:
```python
# 在测试脚本中添加自定义选择器
table_selectors = [
    ".yida-table-container",
    "[data-component-type='Table']",
    ".custom-data-grid",
    # ... 根据实际 DOM 结构添加
]

# 增加等待时间
page.wait_for_timeout(5000)  # 等待 5 秒

# 检查 iframe
frames = page.frames
for frame in frames:
    if frame.locator("table").count() > 0:
        # 找到了！
```

### 2. 页面刷新慢

**症状**: 刷新时间 > 5 秒

**优化方案**:

#### A. 数据分页
```javascript
// 自定义页面中
this.utils.yida.searchFormDatas({
  formUuid: "FORM-XXX",
  currentPage: 1,
  pageSize: 50,  // 减少每页数量
  searchFieldJson: JSON.stringify({...})
})
```

#### B. 数据缓存
```javascript
const cache = {
  data: null,
  timestamp: 0,
  ttl: 5 * 60 * 1000  // 5 分钟
};

async function loadData(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cache.data && (now - cache.timestamp) < cache.ttl) {
    return cache.data;
  }

  const result = await this.utils.yida.searchFormDatas({...});
  cache.data = result;
  cache.timestamp = now;
  return result;
}
```

#### C. 懒加载
```javascript
// 使用 Intersection Observer
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      loadMoreData();
    }
  });
});

observer.observe(document.querySelector('.load-more-trigger'));
```

### 3. 控制台警告

**症状**: 控制台显示 APLUS/AliMonitor 警告

**原因**: 宜搭平台内部警告

**建议**:
- 不影响功能，可忽略
- 如需处理，联系宜搭技术支持

### 4. Cookie 失效

**症状**: 测试失败，提示未登录

**解决方案**:
```bash
# 重新登录
python3 .claude/skills/yida-auth/scripts/login.py

# 或清除 Cookie 后重新登录
rm .claude/skills/.cache/cookies.json
python3 .claude/skills/yida-auth/scripts/login.py
```

## 性能优化建议

### 页面加载优化

| 优化项 | 目标值 | 当前值 | 优先级 |
|--------|--------|--------|--------|
| 首次加载 | < 3s | 测试中 | P0 |
| 页面刷新 | < 5s | 测试中 | P0 |
| 数据查询 | < 2s | 测试中 | P1 |
| 组件渲染 | < 1s | 测试中 | P2 |

### 具体措施

1. **减少初始数据量**
   - 使用分页（每页 20-50 条）
   - 延迟加载非关键数据
   - 使用虚拟滚动

2. **优化查询条件**
   - 添加索引字段
   - 限制查询时间范围
   - 只查询必要字段

3. **启用缓存**
   - 静态资源缓存
   - API 响应缓存
   - 本地存储缓存

4. **代码优化**
   - 减少 re-render
   - 使用防抖/节流
   - 优化事件监听

## 最佳实践

### 1. 定期测试
```bash
# 添加到 crontab
0 9 * * * cd /path/to/project && python3 scripts/smart-test-yida.py >> logs/test.log 2>&1
```

### 2. 持续监控
- 关键指标：加载时间、错误率、成功率
- 告警阈值：加载 > 5s、错误率 > 1%
- 通知方式：邮件、钉钉、企业微信

### 3. 测试驱动开发
```bash
# 1. 编写测试
python3 scripts/smart-test-yida.py $PAGE_URL

# 2. 查看报告
open .cache/test-reports/analysis-*.md

# 3. 优化代码
# ... 修改代码 ...

# 4. 重新测试
python3 scripts/smart-test-yida.py $PAGE_URL

# 5. 对比结果
# 比较优化前后的测试报告
```

### 4. 团队协作
- 提交代码前运行测试
- PR 中包含测试报告
- 定期 review 测试结果
- 共享优化经验

## 进阶用法

### 自定义测试脚本

```python
#!/usr/bin/env python3
from smart_test_yida import SmartTestResult
from playwright.sync_api import sync_playwright

def custom_test(page_url):
    result = SmartTestResult(page_url)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=False)
        page = browser.new_page()

        # 1. 你的自定义测试逻辑
        page.goto(page_url)

        # 2. 添加测试结果
        result.add_test("自定义测试1", True, "测试通过")

        # 3. 执行特定操作
        page.click("button.submit")
        result.add_test("提交测试", True, "提交成功")

        browser.close()

    return result

if __name__ == "__main__":
    result = custom_test("https://your-page-url")
    result.print_summary()
    result.save_report()
```

### 批量测试

```bash
#!/bin/bash
# batch-test.sh

PAGES=(
    "https://wz14g.aliwork.com/APP_XXX/admin/FORM_XXX1"
    "https://wz14g.aliwork.com/APP_XXX/admin/FORM_XXX2"
    "https://wz14g.aliwork.com/APP_XXX/custom/FORM_XXX3"
)

for page in "${PAGES[@]}"; do
    echo "Testing: $page"
    python3 scripts/smart-test-yida.py "$page"
    echo "---"
done

echo "All tests completed!"
```

## 参考资料

| 文档 | 路径 | 说明 |
|------|------|------|
| Playwright 官方文档 | https://playwright.dev/python/ | Playwright Python API |
| 宜搭 JS API | `../yida-custom-page/reference/yida-api.md` | 宜搭前端 API 文档 |
| 测试报告示例 | `.cache/test-reports/` | 历史测试报告 |

---

## 更新日志

### v1.0.0 (2026-03-16)
- ✨ 首次发布
- ✅ 支持多种页面类型
- ✅ 自动生成测试报告
- ✅ 提供优化建议
- 📝 完整文档

---

**维护者**: Claude Code AI
**最后更新**: 2026-03-16
**反馈**: 如有问题请提交 Issue
