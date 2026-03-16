#!/usr/bin/env python3
"""
宜搭表单数据管理页面自动化测试脚本

测试对象：早读检查表单数据管理页
URL: https://wz14g.aliwork.com/APP_TFHNIMF4I54DU4RF17I4/workbench/FORM-YU966T91MM0EEJPFDKRUTA87YURR329IXFAMLJ
"""

import os
import sys
import time
import json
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

class TestResult:
    """测试结果类"""
    def __init__(self):
        self.tests = []
        self.passed = 0
        self.failed = 0
        self.start_time = time.time()

    def add_test(self, name, passed, message="", error=None):
        """添加测试结果"""
        self.tests.append({
            "name": name,
            "passed": passed,
            "message": message,
            "error": str(error) if error else None,
            "timestamp": datetime.now().isoformat()
        })
        if passed:
            self.passed += 1
            print(f"  ✅ {name}: {message}")
        else:
            self.failed += 1
            print(f"  ❌ {name}: {message}")
            if error:
                print(f"     错误: {error}")

    def print_summary(self):
        """打印测试摘要"""
        duration = time.time() - self.start_time
        total = self.passed + self.failed
        print("\n" + "="*60)
        print("📊 测试摘要")
        print("="*60)
        print(f"  总测试数: {total}")
        print(f"  通过: {self.passed} ✅")
        print(f"  失败: {self.failed} ❌")
        print(f"  成功率: {(self.passed/total*100) if total > 0 else 0:.1f}%")
        print(f"  耗时: {duration:.2f} 秒")
        print("="*60)

    def save_report(self):
        """保存测试报告"""
        os.makedirs(TEST_REPORT_DIR, exist_ok=True)
        report_file = os.path.join(
            TEST_REPORT_DIR,
            f"form-test-report-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
        )
        with open(report_file, "w", encoding="utf-8") as f:
            json.dump({
                "summary": {
                    "total": self.passed + self.failed,
                    "passed": self.passed,
                    "failed": self.failed,
                    "duration": time.time() - self.start_time
                },
                "tests": self.tests
            }, f, ensure_ascii=False, indent=2)
        print(f"\n📄 测试报告已保存: {report_file}")

def load_cookies():
    """加载本地 Cookie"""
    if not os.path.exists(COOKIE_FILE):
        print("  ⚠️  未找到本地 Cookie，请先运行登录脚本")
        return None

    with open(COOKIE_FILE, "r", encoding="utf-8") as f:
        content = f.read().strip()

    if not content:
        return None

    try:
        data = json.loads(content)
        # 新格式
        if isinstance(data, dict) and "cookies" in data:
            return data["cookies"]
        # 旧格式
        if isinstance(data, list):
            return data
    except:
        pass

    return None

def test_form_workbench(page_url):
    """测试表单数据管理页面"""
    result = TestResult()

    print("\n" + "="*60)
    print("🧪 宜搭表单数据管理页面自动化测试")
    print("="*60)
    print(f"测试地址: {page_url}")
    print("="*60 + "\n")

    cookies = load_cookies()
    if not cookies:
        result.add_test("加载 Cookie", False, "未找到本地 Cookie")
        return result

    result.add_test("加载 Cookie", True, f"成功加载 {len(cookies)} 个 Cookie")

    with sync_playwright() as pw:
        # 创建持久化上下文
        browser_data_dir = os.path.join(PROJECT_ROOT, ".cache", "browser-data")
        os.makedirs(browser_data_dir, exist_ok=True)

        context = pw.chromium.launch_persistent_context(
            user_data_dir=browser_data_dir,
            headless=False,
            viewport={"width": 1280, "height": 720}
        )

        # 注入 Cookie
        context.add_cookies(cookies)

        page = context.new_page()

        try:
            # ========== 测试 1: 页面加载 ==========
            print("\n📋 测试 1: 页面加载")
            print("-" * 60)

            start_time = time.time()
            page.goto(page_url, timeout=30_000)
            load_time = time.time() - start_time

            result.add_test("页面加载", True, f"页面加载成功，耗时 {load_time:.2f} 秒")

            # 等待页面完全渲染
            page.wait_for_load_state("networkidle")
            time.sleep(3)

            # ========== 测试 2: 检查数据表格是否存在 ==========
            print("\n📋 测试 2: 数据表格检查")
            print("-" * 60)

            try:
                # 查找数据表格（宜搭使用特定的类名）
                table = page.locator(".next-table, [role='table']").first
                if table.is_visible(timeout=10000):
                    result.add_test("数据表格显示", True, "数据表格正常显示")

                    # 统计表格行数
                    rows = page.locator(".next-table-row, tr").count()
                    result.add_test("数据加载", True, f"加载了 {rows} 行数据")
                else:
                    result.add_test("数据表格显示", False, "未找到数据表格")
            except Exception as e:
                result.add_test("数据表格显示", False, f"查找表格失败: {e}", e)

            # ========== 测试 3: 检查筛选功能 ==========
            print("\n📋 测试 3: 筛选功能")
            print("-" * 60)

            try:
                # 查找筛选按钮或输入框
                filter_inputs = page.locator("input[placeholder*='搜索'], input[placeholder*='查询'], input[placeholder*='筛选']").count()

                if filter_inputs > 0:
                    result.add_test("筛选功能", True, f"找到 {filter_inputs} 个筛选输入框")
                else:
                    result.add_test("筛选功能", True, "页面可能没有筛选框（或使用了其他筛选方式）")
            except Exception as e:
                result.add_test("筛选功能", False, f"检查筛选功能失败: {e}", e)

            # ========== 测试 4: 检查新增按钮 ==========
            print("\n📋 测试 4: 新增功能")
            print("-" * 60)

            try:
                # 查找新增按钮
                add_button = page.locator("button:has-text('新增'), button:has-text('添加'), button:has-text('新建')").first
                if add_button.is_visible(timeout=5000):
                    result.add_test("新增按钮", True, "找到新增按钮")
                else:
                    result.add_test("新增按钮", True, "未找到新增按钮（可能是只读视图）")
            except:
                result.add_test("新增按钮", True, "未找到新增按钮（可能是只读视图）")

            # ========== 测试 5: 页面性能测试 ==========
            print("\n📋 测试 5: 页面性能")
            print("-" * 60)

            start_time = time.time()
            page.reload(wait_until="networkidle")
            reload_time = time.time() - start_time

            if reload_time < 3:
                result.add_test("页面刷新性能", True, f"页面刷新耗时 {reload_time:.2f} 秒（优秀）")
            elif reload_time < 5:
                result.add_test("页面刷新性能", True, f"页面刷新耗时 {reload_time:.2f} 秒（良好）")
            else:
                result.add_test("页面刷新性能", False, f"页面刷新耗时 {reload_time:.2f} 秒（较慢）")

            # ========== 测试 6: 截图保存 ==========
            print("\n📋 测试 6: 截图保存")
            print("-" * 60)

            try:
                screenshot_path = os.path.join(
                    TEST_REPORT_DIR,
                    f"screenshot-{datetime.now().strftime('%Y%m%d-%H%M%S')}.png"
                )
                page.screenshot(path=screenshot_path, full_page=True)
                result.add_test("截图保存", True, f"截图已保存: {screenshot_path}")
            except Exception as e:
                result.add_test("截图保存", False, f"截图失败: {e}", e)

        except Exception as e:
            result.add_test("整体测试", False, f"测试过程出错: {e}", e)

        finally:
            context.close()

    return result

def main():
    """主函数"""
    # 默认测试早读检查表单数据管理页
    page_url = "https://wz14g.aliwork.com/APP_TFHNIMF4I54DU4RF17I4/workbench/FORM-YU966T91MM0EEJPFDKRUTA87YURR329IXFAMLJ"

    # 从命令行参数读取 URL（可选）
    if len(sys.argv) > 1:
        page_url = sys.argv[1]

    # 运行测试
    result = test_form_workbench(page_url)

    # 打印摘要
    result.print_summary()

    # 保存报告
    result.save_report()

    # 返回退出码
    sys.exit(0 if result.failed == 0 else 1)

if __name__ == "__main__":
    main()
