#!/usr/bin/env python3
"""
宜搭智能页面测试脚本

自动检测页面类型并执行相应测试：
- 表单提交页 (/submission/)
- 数据管理页 (/workbench/)
- 自定义页面 (/custom/)
- 管理页面 (/admin/)
"""

import os
import sys
import time
import json
import re
from datetime import datetime
from playwright.sync_api import sync_playwright

# 查找项目根目录
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = SCRIPT_DIR
while True:
    if os.path.exists(os.path.join(PROJECT_ROOT, "README.md")) or os.path.isdir(os.path.join(PROJECT_ROOT, ".git")):
        break
    parent = os.path.dirname(PROJECT_ROOT)
    if parent == PROJECT_ROOT:
        break
    PROJECT_ROOT = parent

COOKIE_FILE = os.path.join(PROJECT_ROOT, ".claude", "skills", ".cache", "cookies.json")
TEST_REPORT_DIR = os.path.join(PROJECT_ROOT, ".cache", "test-reports")

class SmartTestResult:
    """智能测试结果类"""
    def __init__(self, page_url):
        self.page_url = page_url
        self.page_type = self._detect_page_type(page_url)
        self.tests = []
        self.passed = 0
        self.failed = 0
        self.warnings = 0
        self.start_time = time.time()

    def _detect_page_type(self, url):
        """检测页面类型"""
        if "/submission/" in url:
            return "表单提交页"
        elif "/workbench/" in url:
            return "数据管理页"
        elif "/custom/" in url:
            return "自定义页面"
        elif "/admin/" in url:
            return "管理页面"
        elif "/formDetail/" in url:
            return "表单详情页"
        else:
            return "未知类型"

    def add_test(self, name, passed, message="", warning=False):
        """添加测试结果"""
        self.tests.append({
            "name": name,
            "passed": passed,
            "message": message,
            "warning": warning,
            "timestamp": datetime.now().isoformat()
        })

        if passed:
            self.passed += 1
            status = "⚠️ " if warning else "✅ "
            print(f"  {status}{name}: {message}")
        else:
            self.failed += 1
            print(f"  ❌ {name}: {message}")

        if warning:
            self.warnings += 1

    def print_summary(self):
        """打印测试摘要"""
        duration = time.time() - self.start_time
        total = self.passed + self.failed

        print("\n" + "="*70)
        print("📊 测试摘要")
        print("="*70)
        print(f"  页面类型: {self.page_type}")
        print(f"  测试地址: {self.page_url}")
        print(f"  总测试数: {total}")
        print(f"  通过: {self.passed} ✅")
        print(f"  失败: {self.failed} ❌")
        print(f"  警告: {self.warnings} ⚠️")
        print(f"  成功率: {(self.passed/total*100) if total > 0 else 0:.1f}%")
        print(f"  耗时: {duration:.2f} 秒")
        print("="*70)

    def save_report(self):
        """保存测试报告"""
        os.makedirs(TEST_REPORT_DIR, exist_ok=True)
        report_file = os.path.join(
            TEST_REPORT_DIR,
            f"smart-test-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
        )
        with open(report_file, "w", encoding="utf-8") as f:
            json.dump({
                "page_url": self.page_url,
                "page_type": self.page_type,
                "summary": {
                    "total": self.passed + self.failed,
                    "passed": self.passed,
                    "failed": self.failed,
                    "warnings": self.warnings,
                    "duration": time.time() - self.start_time
                },
                "tests": self.tests
            }, f, ensure_ascii=False, indent=2)
        print(f"\n📄 测试报告: {report_file}")

def load_cookies():
    """加载 Cookie"""
    if not os.path.exists(COOKIE_FILE):
        return None

    with open(COOKIE_FILE, "r", encoding="utf-8") as f:
        content = f.read().strip()

    if not content:
        return None

    try:
        data = json.loads(content)
        if isinstance(data, dict) and "cookies" in data:
            return data["cookies"]
        if isinstance(data, list):
            return data
    except:
        pass

    return None

def smart_test_page(page_url):
    """智能测试页面"""
    result = SmartTestResult(page_url)

    print("\n" + "="*70)
    print("🧪 宜搭页面智能测试")
    print("="*70)
    print(f"  页面类型: {result.page_type}")
    print(f"  测试地址: {page_url}")
    print("="*70 + "\n")

    cookies = load_cookies()
    if not cookies:
        result.add_test("Cookie 加载", False, "未找到本地 Cookie")
        return result

    result.add_test("Cookie 加载", True, f"成功加载 {len(cookies)} 个 Cookie")

    with sync_playwright() as pw:
        browser_data_dir = os.path.join(PROJECT_ROOT, ".cache", "browser-data")
        os.makedirs(browser_data_dir, exist_ok=True)

        context = pw.chromium.launch_persistent_context(
            user_data_dir=browser_data_dir,
            headless=False,
            viewport={"width": 1280, "height": 720}
        )

        context.add_cookies(cookies)
        page = context.new_page()

        # 监听控制台
        console_logs = []
        def handle_console(msg):
            console_logs.append({
                "type": msg.type,
                "text": msg.text,
                "time": datetime.now().isoformat()
            })
            # 只打印重要日志
            if msg.type in ["error", "warning"] or "错误" in msg.text or "失败" in msg.text:
                print(f"  📝 [{msg.type}] {msg.text[:100]}")

        page.on("console", handle_console)

        try:
            # ========== 通用测试 ==========
            print("\n📋 第一阶段：基础功能测试")
            print("-" * 70)

            # 1. 页面加载
            start_time = time.time()
            response = page.goto(page_url, timeout=30_000)
            load_time = time.time() - start_time

            if response and response.ok:
                result.add_test("页面加载", True, f"加载成功，耗时 {load_time:.2f}s")
            else:
                result.add_test("页面加载", False, f"加载失败，状态码: {response.status if response else 'unknown'}")
                return result

            # 等待页面稳定
            page.wait_for_load_state("networkidle")
            time.sleep(3)

            # 2. 截图
            screenshot_path = os.path.join(
                TEST_REPORT_DIR,
                f"screenshot-{datetime.now().strftime('%Y%m%d-%H%M%S')}.png"
            )
            page.screenshot(path=screenshot_path, full_page=True)
            result.add_test("页面截图", True, f"已保存: {screenshot_path}")

            # ========== 根据页面类型执行特定测试 ==========
            print(f"\n📋 第二阶段：{result.page_type}专项测试")
            print("-" * 70)

            if result.page_type == "表单提交页":
                test_form_submission_page(page, result)
            elif result.page_type == "数据管理页":
                test_workbench_page(page, result)
            elif result.page_type == "自定义页面":
                test_custom_page(page, result)
            elif result.page_type == "管理页面":
                test_admin_page(page, result)
            elif result.page_type == "表单详情页":
                test_form_detail_page(page, result)
            else:
                test_generic_page(page, result)

            # ========== 性能测试 ==========
            print("\n📋 第三阶段：性能测试")
            print("-" * 70)

            start_time = time.time()
            page.reload(wait_until="networkidle")
            reload_time = time.time() - start_time

            if reload_time < 3:
                result.add_test("刷新性能", True, f"{reload_time:.2f}s (优秀)")
            elif reload_time < 5:
                result.add_test("刷新性能", True, f"{reload_time:.2f}s (良好)", warning=True)
            else:
                result.add_test("刷新性能", False, f"{reload_time:.2f}s (较慢)")

            # 检查控制台错误
            error_count = sum(1 for log in console_logs if log["type"] == "error")
            if error_count > 0:
                result.add_test("控制台错误", False, f"发现 {error_count} 个错误", warning=True)
            else:
                result.add_test("控制台错误", True, "无控制台错误")

        except Exception as e:
            result.add_test("整体测试", False, f"测试异常: {str(e)}")

        finally:
            context.close()

    return result

def test_form_submission_page(page, result):
    """测试表单提交页"""
    # 检查表单字段
    try:
        inputs = page.locator("input, select, textarea").count()
        result.add_test("表单字段", True, f"找到 {inputs} 个输入字段")
    except:
        result.add_test("表单字段", False, "未找到表单字段")

    # 检查提交按钮
    try:
        submit_btn = page.locator("button:has-text('提交'), button:has-text('保存')").first
        if submit_btn.is_visible(timeout=3000):
            result.add_test("提交按钮", True, "找到提交按钮")
        else:
            result.add_test("提交按钮", False, "未找到提交按钮")
    except:
        result.add_test("提交按钮", False, "未找到提交按钮")

def test_workbench_page(page, result):
    """测试数据管理页"""
    # 检查数据表格
    try:
        # 扩展选择器列表，包含 ReactVirtualized 等
        table_selectors = [
            ".next-table",
            "[role='table']",
            "table",
            ".data-table",
            ".table-container",
            # 新增：ReactVirtualized 虚拟滚动
            "[role='grid']",
            ".ReactVirtualized__Grid",
            ".ReactVirtualized__Table",
            # 新增：宜搭自定义
            ".yida-table",
            ".form-table",
        ]

        table_found = False
        matched_selector = None

        for selector in table_selectors:
            count = page.locator(selector).count()
            if count > 0:
                table_found = True
                matched_selector = selector

                # 尝试统计数据行
                rows = 0
                try:
                    # 多种行选择器
                    row_selectors = [
                        f"{selector} tr",
                        f"{selector} .next-table-row",
                        f"{selector} [role='row']",
                        "[role='row']"
                    ]
                    for row_sel in row_selectors:
                        rows = page.locator(row_sel).count()
                        if rows > 0:
                            break
                except:
                    pass

                result.add_test("数据表格", True, f"找到表格 ({selector})，{rows} 行数据")
                break

        if not table_found:
            # 检查 iframe 中是否有数据
            try:
                frames = page.frames
                for i, frame in enumerate(frames):
                    for selector in table_selectors:
                        if frame.locator(selector).count() > 0:
                            rows = frame.locator("[role='row'], tr").count()
                            result.add_test("数据表格", True, f"在 iframe {i} 中找到表格，{rows} 行数据")
                            table_found = True
                            break
                    if table_found:
                        break
            except:
                pass

        if not table_found:
            # 最后尝试：查找包含 row 类的元素
            try:
                rows = page.locator("[class*='row']").count()
                if rows > 10:  # 如果有超过10个，可能是数据列表
                    result.add_test("数据展示", True, f"找到 {rows} 个数据行元素")
                else:
                    result.add_test("数据表格", False, "未找到数据表格", warning=True)
            except:
                result.add_test("数据表格", False, "未找到数据表格", warning=True)
    except Exception as e:
        result.add_test("数据表格", False, f"检查失败: {e}")

    # 检查筛选和搜索
    try:
        search_inputs = page.locator("input[placeholder*='搜索'], input[placeholder*='查询'], input[placeholder*='筛选']").count()
        if search_inputs > 0:
            result.add_test("搜索筛选", True, f"找到 {search_inputs} 个搜索框")
        else:
            result.add_test("搜索筛选", True, "无搜索框", warning=True)
    except:
        pass

def test_custom_page(page, result):
    """测试自定义页面"""
    # 检查自定义内容
    try:
        # 检查是否有 React 组件渲染
        content_elements = page.locator("div, section, article").count()
        result.add_test("页面内容", True, f"找到 {content_elements} 个内容元素")
    except:
        result.add_test("页面内容", False, "未找到页面内容")

    # 检查交互元素
    try:
        buttons = page.locator("button").count()
        links = page.locator("a").count()
        result.add_test("交互元素", True, f"{buttons} 个按钮，{links} 个链接")
    except:
        pass

def test_admin_page(page, result):
    """测试管理页面"""
    # 检查管理功能
    try:
        # 检查是否有设置面板
        panels = page.locator(".next-panel, .panel, [role='region']").count()
        if panels > 0:
            result.add_test("管理面板", True, f"找到 {panels} 个面板")
        else:
            result.add_test("管理面板", True, "无面板（可能是列表页）", warning=True)
    except:
        pass

    # 检查操作按钮
    try:
        action_buttons = page.locator("button").count()
        result.add_test("操作按钮", True, f"找到 {action_buttons} 个按钮")
    except:
        pass

    # 调用通用表格测试
    test_workbench_page(page, result)

def test_form_detail_page(page, result):
    """测试表单详情页"""
    # 检查详情展示
    try:
        detail_items = page.locator(".detail-item, .form-item, [class*='detail']").count()
        result.add_test("详情展示", True, f"找到 {detail_items} 个详情项")
    except:
        result.add_test("详情展示", False, "未找到详情内容")

def test_generic_page(page, result):
    """测试通用页面"""
    try:
        # 检查基本内容
        divs = page.locator("div").count()
        result.add_test("页面内容", True, f"找到 {divs} 个元素")
    except:
        result.add_test("页面内容", False, "页面内容检查失败")

def main():
    """主函数"""
    # 默认测试 URL
    page_url = "https://wz14g.aliwork.com/APP_TFHNIMF4I54DU4RF17I4/admin/FORM-1EF6C421B62E4304BBF19D8C439C7A5014R1"

    if len(sys.argv) > 1:
        page_url = sys.argv[1]

    result = smart_test_page(page_url)
    result.print_summary()
    result.save_report()

    sys.exit(0 if result.failed == 0 else 1)

if __name__ == "__main__":
    main()
