#!/usr/bin/env python3
from __future__ import annotations

import argparse
import shutil
import sys
from tempfile import TemporaryDirectory
from pathlib import Path

from yida_common import ensure_dir, find_project_root, list_skill_dirs, overlay_directory, print_section, remove_path, replace_directory, run


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = find_project_root(SCRIPT_DIR)
DEFAULT_REPO = "https://github.com/openyida/yida-skills.git"
DEFAULT_BRANCH = "main"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Install OpenYIDA skills into the local project.")
    parser.add_argument("--repo", default=DEFAULT_REPO, help="Git URL for the Yida skills repository")
    parser.add_argument("--branch", default=DEFAULT_BRANCH, help="Git branch to install from")
    parser.add_argument("--skip-deps", action="store_true", help="Skip npm install for publish dependencies")
    parser.add_argument("--skip-doctor", action="store_true", help="Skip running yida_doctor.py after install")
    parser.add_argument(
        "--fast-doctor",
        action="store_true",
        help="Skip Playwright browser launch during the post-install doctor run",
    )
    parser.add_argument(
        "--strict-doctor",
        action="store_true",
        help="Fail installation if Playwright Python dependencies are missing",
    )
    return parser.parse_args()


def sync_cache(repo_url: str, branch: str, cache_repo: Path) -> None:
    print_section("Fetch Skills Repo")
    if (cache_repo / ".git").exists() and (cache_repo / "skills").exists():
        if is_dirty_worktree(cache_repo):
            print(f"Cached repo at {cache_repo} has local changes; skipping in-place update")
            return
        print(f"Updating cached repo at {cache_repo}")
        try:
            run(["git", "-C", str(cache_repo), "pull", "--ff-only", "origin", branch])
        except Exception as exc:
            print(f"Warning: update failed, continuing with cached repo: {exc}")
        return

    if cache_repo.exists():
        print(f"Removing incomplete cache at {cache_repo}")
        remove_path(cache_repo)
    print(f"Cloning {repo_url} ({branch}) into {cache_repo}")
    run(["git", "clone", "-b", branch, "--depth", "1", repo_url, str(cache_repo)])


def is_dirty_worktree(repo: Path) -> bool:
    completed = run(
        ["git", "-C", str(repo), "status", "--porcelain"],
        capture_output=True,
        check=False,
    )
    return bool((completed.stdout or "").strip())


def install_skill_dirs(skills_source: Path, skills_target: Path) -> list[str]:
    print_section("Install Skills")
    ensure_dir(skills_target)
    installed: list[str] = []
    desired_names = {skill_dir.name for skill_dir in list_skill_dirs(skills_source)}

    existing_names = {
        path.name
        for path in skills_target.iterdir()
        if path.is_dir() and path.name.startswith("yida-")
    }

    stale_names = sorted(existing_names - desired_names)
    for stale_name in stale_names:
        stale_path = skills_target / stale_name
        remove_path(stale_path)
        print(f"Removed stale skill -> {stale_path}")

    for skill_dir in list_skill_dirs(skills_source):
        if not (skill_dir / "SKILL.md").exists():
            print(f"Skipping internal directory without SKILL.md -> {skill_dir.name}")
            continue
        target = skills_target / skill_dir.name
        replace_directory(skill_dir, target)
        installed.append(skill_dir.name)
        print(f"Installed {skill_dir.name} -> {target}")
    if not installed:
        raise RuntimeError(f"No Yida skills found under {skills_source}")
    return installed


def install_shared_dir(skills_source: Path, skills_target: Path) -> list[str]:
    shared_source = skills_source / "shared"
    if not shared_source.exists():
        return []

    target = skills_target / "shared"
    replace_directory(shared_source, target)
    print(f"Installed shared -> {target}")

    legacy_runtime = skills_target / "yida-runtime"
    if legacy_runtime.exists():
        remove_path(legacy_runtime)
        print(f"Removed legacy internal runtime -> {legacy_runtime}")

    return ["shared"]


def install_publish_deps(skills_target: Path) -> None:
    publish_scripts = skills_target / "yida-publish-page" / "scripts"
    package_json = publish_scripts / "package.json"
    if not package_json.exists():
        raise RuntimeError(f"Missing package.json at {package_json}")
    print_section("Install Publish Dependencies")
    run(["npm", "install"], cwd=publish_scripts)


def stash_publish_deps(skills_target: Path) -> tuple[Path | None, TemporaryDirectory | None]:
    publish_node_modules = skills_target / "yida-publish-page" / "scripts" / "node_modules"
    if not publish_node_modules.exists():
        return None, None

    temp_dir = TemporaryDirectory(prefix="yida-publish-deps-", dir=str(skills_target.parent))
    stashed_path = Path(temp_dir.name) / "node_modules"
    shutil.move(str(publish_node_modules), str(stashed_path))
    return stashed_path, temp_dir


def restore_publish_deps(skills_target: Path, stashed_path: Path | None, temp_dir: TemporaryDirectory | None) -> None:
    if stashed_path is None or temp_dir is None or not stashed_path.exists():
        return

    target = skills_target / "yida-publish-page" / "scripts" / "node_modules"
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        shutil.rmtree(target)
    shutil.move(str(stashed_path), str(target))
    temp_dir.cleanup()


def apply_skill_overrides(overrides_root: Path, skills_target: Path) -> list[Path]:
    print_section("Apply Local Skill Overrides")
    copied = overlay_directory(overrides_root, skills_target)
    if copied:
        print(f"Applied {len(copied)} override files from {overrides_root}")
    else:
        print(f"No local overrides found under {overrides_root}")
    return copied


def run_doctor(fast: bool, strict: bool) -> None:
    print_section("Run Doctor")
    command = [sys.executable, str(PROJECT_ROOT / "scripts" / "yida_doctor.py")]
    if fast:
        command.append("--fast")
    if not strict:
        command.append("--allow-missing-playwright")
    run(command, cwd=PROJECT_ROOT)


def main() -> int:
    args = parse_args()

    cache_dir = PROJECT_ROOT / ".cache"
    claude_dir = PROJECT_ROOT / ".claude"
    overrides_root = PROJECT_ROOT / "skill-overrides"
    cache_repo = cache_dir / "yida-skills"
    skills_source = cache_repo / "skills"
    skills_target = claude_dir / "skills"

    ensure_dir(cache_dir)
    ensure_dir(claude_dir)

    stashed_publish_deps, stashed_publish_temp = (None, None)
    if args.skip_deps:
        stashed_publish_deps, stashed_publish_temp = stash_publish_deps(skills_target)

    sync_cache(args.repo, args.branch, cache_repo)
    installed = install_skill_dirs(skills_source, skills_target)
    installed += install_shared_dir(skills_source, skills_target)
    override_files = apply_skill_overrides(overrides_root, skills_target)

    if not args.skip_deps:
        install_publish_deps(skills_target)
    else:
        restore_publish_deps(skills_target, stashed_publish_deps, stashed_publish_temp)

    if not args.skip_doctor:
        run_doctor(fast=args.fast_doctor, strict=args.strict_doctor)

    print_section("Done")
    print(f"Project root: {PROJECT_ROOT}")
    print(f"Installed {len(installed)} entries: {', '.join(installed)}")
    print(f"Applied {len(override_files)} local override files")
    print("Restart your AI coding tool if it caches skill discovery.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
