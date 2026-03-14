#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from dataclasses import asdict, dataclass
from pathlib import Path

from yida_common import ensure_dir, find_project_root, parse_version, run


@dataclass
class CheckResult:
    name: str
    ok: bool
    detail: str


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = find_project_root(SCRIPT_DIR)


def read_json_if_exists(path: Path) -> dict:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def load_merged_config() -> tuple[dict, str]:
    config_path = PROJECT_ROOT / "config.json"
    config_local_path = PROJECT_ROOT / "config.local.json"

    if not config_path.exists() and not config_local_path.exists():
        raise FileNotFoundError(f"missing at {config_path}")

    base_config = read_json_if_exists(config_path)
    local_config = read_json_if_exists(config_local_path)
    merged = {**base_config, **local_config}
    merged["serverAuth"] = {
        **(base_config.get("serverAuth") or {}),
        **(local_config.get("serverAuth") or {}),
    }

    source_label = "config.json"
    if config_path.exists() and config_local_path.exists():
        source_label = "config.json + config.local.json"
    elif config_local_path.exists() and not config_path.exists():
        source_label = "config.local.json"

    return merged, source_label


def check_python() -> CheckResult:
    version = f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}"
    ok = sys.version_info >= (3, 8)
    detail = version if ok else f"{version} (need >= 3.8)"
    return CheckResult("Python", ok, detail)


def check_command(name: str, args: list[str], min_version: tuple[int, ...] | None = None) -> CheckResult:
    try:
        completed = run(args, capture_output=True)
    except FileNotFoundError:
        return CheckResult(name, False, "not found")
    except Exception as exc:  # pragma: no cover - defensive
        return CheckResult(name, False, str(exc))

    output = (completed.stdout or completed.stderr).strip()
    if min_version is not None:
        parsed = parse_version(output)
        ok = parsed >= min_version
        needed = ".".join(str(part) for part in min_version)
        detail = output if ok else f"{output} (need >= {needed})"
        return CheckResult(name, ok, detail)
    return CheckResult(name, True, output or "ok")


def check_config() -> CheckResult:
    try:
        data, source_label = load_merged_config()
    except FileNotFoundError as exc:
        return CheckResult("config.json", False, str(exc))
    except json.JSONDecodeError as exc:
        return CheckResult("config.json", False, f"invalid JSON: {exc}")
    missing = [key for key in ("loginUrl", "defaultBaseUrl") if not data.get(key)]
    if missing:
        return CheckResult("config.json", False, f"missing keys: {', '.join(missing)}")
    return CheckResult("config.json", True, f"{source_label}: {data['loginUrl']} -> {data['defaultBaseUrl']}")


def check_cache_dir() -> CheckResult:
    cache_dir = PROJECT_ROOT / ".cache"
    try:
        ensure_dir(cache_dir)
        with tempfile.NamedTemporaryFile(dir=cache_dir, delete=False) as handle:
            temp_name = handle.name
        os.unlink(temp_name)
    except Exception as exc:  # pragma: no cover - filesystem-specific
        return CheckResult(".cache", False, f"not writable: {exc}")
    return CheckResult(".cache", True, str(cache_dir))


def check_skills() -> CheckResult:
    skills_dir = PROJECT_ROOT / ".claude" / "skills"
    required = (
        "yida-app",
        "yida-login",
        "yida-server-auth",
        "yida-logout",
        "yida-create-app",
        "yida-create-page",
        "yida-create-form-page",
        "yida-custom-page",
        "yida-form-records",
        "yida-attachments",
        "yida-process",
        "yida-task",
        "yida-page-settings",
        "yida-remote-api",
        "yida-connector",
        "yida-report",
        "yida-component",
        "yida-get-schema",
        "yida-publish-page",
    )
    missing = [name for name in required if not (skills_dir / name).exists()]
    if missing:
        return CheckResult(".claude/skills", False, f"missing: {', '.join(missing)}")
    return CheckResult(".claude/skills", True, f"{len(required)} Yida skills found")


def check_publish_deps() -> CheckResult:
    publish_dir = PROJECT_ROOT / ".claude" / "skills" / "yida-publish-page" / "scripts" / "node_modules"
    if not publish_dir.exists():
        return CheckResult("publish deps", False, "node_modules missing for yida-publish-page")
    return CheckResult("publish deps", True, str(publish_dir))


def check_playwright(skip_browser_launch: bool) -> CheckResult:
    try:
        from playwright.sync_api import sync_playwright
    except Exception as exc:
        return CheckResult("Playwright", False, f"import failed: {exc}")

    if skip_browser_launch:
        return CheckResult("Playwright", True, "module import ok (browser launch skipped)")

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            page = browser.new_page()
            page.goto("data:text/html,<title>ok</title>", timeout=30_000)
            title = page.title()
            browser.close()
    except Exception as exc:  # pragma: no cover - runtime dependency
        return CheckResult("Playwright", False, f"browser launch failed: {exc}")
    return CheckResult("Playwright", True, f"Chromium launch ok ({title})")


def render(results: list[CheckResult], as_json: bool, allowed_missing: set[str]) -> None:
    if as_json:
        print(json.dumps([asdict(item) for item in results], ensure_ascii=False, indent=2))
        return
    print("Yida Doctor")
    print(f"Project Root: {PROJECT_ROOT}")
    for item in results:
        if item.ok:
            status = "PASS"
        elif item.name in allowed_missing:
            status = "WARN"
        else:
            status = "FAIL"
        print(f"- {status:4} {item.name}: {item.detail}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify the local Yida development environment.")
    parser.add_argument("--json", action="store_true", help="Print results as JSON")
    parser.add_argument(
        "--fast",
        action="store_true",
        help="Skip the Playwright browser launch check",
    )
    parser.add_argument(
        "--allow-missing-playwright",
        action="store_true",
        help="Treat a missing Playwright dependency as a warning instead of a failure",
    )
    args = parser.parse_args()

    results = [
        check_python(),
        check_command("Git", ["git", "--version"]),
        check_command("Node.js", ["node", "-v"], min_version=(16, 0, 0)),
        check_command("npm", ["npm", "-v"]),
        check_playwright(skip_browser_launch=args.fast),
        check_config(),
        check_cache_dir(),
        check_skills(),
        check_publish_deps(),
    ]
    allowed_missing: set[str] = set()
    if args.allow_missing_playwright:
        allowed_missing.add("Playwright")

    render(results, as_json=args.json, allowed_missing=allowed_missing)
    return 0 if all(item.ok or item.name in allowed_missing for item in results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
