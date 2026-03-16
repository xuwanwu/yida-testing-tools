#!/usr/bin/env python3
"""
宜搭页面调试脚本 - 帮助找到正确的选择器
"""

import os
import sys
import time
import json
from playwright.sync_api import sync_playwright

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

def load_cookies():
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

def debug_page(page_url):
    """调试页面，找到正确的选择器"""
    print("\n" + "="*70)
    print("🔍 宜搭页面调试工具")
    print("="*70)
    print(f"页面地址: {page_url}")
    print("="*70 + "\n")

    cookies = load_cookies()
    if not cookies:
        print("❌ 未找到 Cookie，请先登录")
        return

    print(f"✅ 加载了 {len(cookies)} 个 Cookie\n")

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

        print("📱 正在加载页面...")
        page.goto(page_url, timeout=30_000)
        page.wait_for_load_state("networkidle")
        time.sleep(3)

        print("\n📋 页面基本信息:")
        print("-" * 70)
        print(f"  标题: {page.title()}")
        print(f"  URL: {page.url}")

        print("\n🔍 查找表格元素:")
        print("-" * 70)

        # 1. 尝试常见表格选择器
        table_selectors = [
            ("next-table", ".next-table"),
            ("role=table", "[role='table']"),
            ("table tag", "table"),
            ("data-table", ".data-table"),
            ("table-container", ".table-container"),
            ("yida-table", ".yida-table"),
            ("form-table", ".form-table"),
            ("data-grid", ".data-grid"),
        ]

        found_selectors = []
        for name, selector in table_selectors:
            count = page.locator(selector).count()
            if count > 0:
                print(f"  ✅ {name:20s} ({selector}): {count} 个")
                found_selectors.append((name, selector))
            else:
                print(f"  ❌ {name:20s} ({selector}): 未找到")

        # 2. 查找包含"表格"关键词的类名
        print("\n🔍 查找包含表格关键词的元素:")
        print("-" * 70)

        table_keywords = ["table", "grid", "list", "data", "tbody", "thead"]
        for keyword in table_keywords:
            elements = page.locator(f"[class*='{keyword}']").count()
            if elements > 0:
                print(f"  ✅ class 包含 '{keyword}': {elements} 个")

        # 3. 查找数据行
        print("\n🔍 查找数据行:")
        print("-" * 70)

        row_selectors = [
            ("tr", "tr"),
            ("next-table-row", ".next-table-row"),
            ("data-row", "[class*='row']"),
            ("list-item", "[class*='item']"),
        ]

        for name, selector in row_selectors:
            count = page.locator(selector).count()
            if count > 0:
                print(f"  ✅ {name:20s}: {count} 个")

        # 4. 查找 iframe
        print("\n🔍 检查 iframe:")
        print("-" * 70)

        frames = page.frames
        print(f"  页面包含 {len(frames)} 个 frame")

        for i, frame in enumerate(frames):
            print(f"\n  Frame {i}: {frame.url}")
            for name, selector in [("table", "table"), (".next-table", ".next-table")]:
                count = frame.locator(selector).count()
                if count > 0:
                    print(f"    ✅ 找到 {selector}: {count} 个")

        # 5. 获取页面HTML结构（前1000字符）
        print("\n📄 页面HTML片段（查找表格相关）:")
        print("-" * 70)

        html = page.content()
        # 查找包含 table 的片段
        import re
        table_patterns = [
            r'<table[^>]*>',
            r'<div[^>]*class="[^"]*table[^"]*"[^>]*>',
            r'<div[^>]*class="[^"]*grid[^"]*"[^>]*>',
        ]

        for pattern in table_patterns:
            matches = re.findall(pattern, html, re.IGNORECASE)
            if matches:
                print(f"  找到 {len(matches)} 个匹配: {pattern}")
                for match in matches[:3]:  # 只显示前3个
                    print(f"    {match[:100]}")

        # 6. 保存完整的DOM结构
        print("\n💾 保存调试信息:")
        print("-" * 70)

        debug_dir = os.path.join(PROJECT_ROOT, ".cache", "debug")
        os.makedirs(debug_dir, exist_ok=True)

        # 保存页面HTML
        html_file = os.path.join(debug_dir, "page-structure.html")
        with open(html_file, "w", encoding="utf-8") as f:
            f.write(html)
        print(f"  ✅ HTML已保存: {html_file}")

        # 保存选择器信息
        selector_file = os.path.join(debug_dir, "found-selectors.json")
        with open(selector_file, "w", encoding="utf-8") as f:
            json.dump({
                "url": page_url,
                "title": page.title(),
                "found_selectors": found_selectors,
                "frames_count": len(frames)
            }, f, ensure_ascii=False, indent=2)
        print(f"  ✅ 选择器已保存: {selector_file}")

        # 保存截图
        screenshot_file = os.path.join(debug_dir, "page-debug.png")
        page.screenshot(path=screenshot_file, full_page=True)
        print(f"  ✅ 截图已保存: {screenshot_file}")

        print("\n" + "="*70)
        print("✅ 调试完成！")
        print("="*70)

        print("\n💡 建议:")
        if found_selectors:
            print(f"  1. 使用找到的选择器: {found_selectors[0][1]}")
            print(f"  2. 在测试脚本中添加此选择器")
        else:
            print("  1. 页面可能使用了自定义组件")
            print("  2. 检查 .cache/debug/page-structure.html")
            print("  3. 或数据可能是异步加载的")

        input("\n按 Enter 关闭浏览器...")
        context.close()

if __name__ == "__main__":
    page_url = "https://wz14g.aliwork.com/APP_TFHNIMF4I54DU4RF17I4/admin/FORM-1EF6C421B62E4304BBF19D8C439C7A5014R1"

    if len(sys.argv) > 1:
        page_url = sys.argv[1]

    debug_page(page_url)
