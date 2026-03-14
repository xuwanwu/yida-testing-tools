#!/usr/bin/env python3
from __future__ import annotations

import argparse
import filecmp
from dataclasses import dataclass, field
from pathlib import Path

from yida_common import ensure_dir, find_project_root, print_section, remove_path, run


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = find_project_root(SCRIPT_DIR)
IGNORED_DIR_NAMES = {"node_modules", "__pycache__"}
IGNORED_FILE_NAMES = {".DS_Store"}
IGNORED_RELATIVE_PATHS = {Path("README.md")}


@dataclass
class DriftAnalysis:
    source_dirty: bool
    missing_override: list[Path] = field(default_factory=list)
    live_only_without_override: list[Path] = field(default_factory=list)
    override_out_of_sync: list[Path] = field(default_factory=list)
    missing_live_for_override: list[Path] = field(default_factory=list)
    stale_overrides: list[Path] = field(default_factory=list)
    sync_candidates: list[Path] = field(default_factory=list)
    prune_candidates: list[Path] = field(default_factory=list)

    @property
    def has_issues(self) -> bool:
        return any(
            (
                self.missing_override,
                self.live_only_without_override,
                self.override_out_of_sync,
                self.missing_live_for_override,
                self.stale_overrides,
            )
        )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Check and sync tracked skill-overrides against .claude/skills."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("check", help="Validate that .claude/skills drift is captured in skill-overrides")
    subparsers.add_parser(
        "sync-from-claude",
        help="Copy changed files from .claude/skills into skill-overrides and prune stale overrides when safe",
    )
    return parser.parse_args()


def should_ignore(relative_path: Path) -> bool:
    if relative_path in IGNORED_RELATIVE_PATHS:
        return True
    if relative_path.name in IGNORED_FILE_NAMES:
        return True
    return any(part in IGNORED_DIR_NAMES for part in relative_path.parts)


def list_files(root: Path) -> set[Path]:
    if not root.exists():
        return set()

    files: set[Path] = set()
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        relative_path = path.relative_to(root)
        if should_ignore(relative_path):
            continue
        files.add(relative_path)
    return files


def files_equal(left: Path, right: Path) -> bool:
    if not left.exists() or not right.exists():
        return False
    return filecmp.cmp(left, right, shallow=False)


def source_is_dirty(cache_repo: Path) -> bool:
    if not (cache_repo / ".git").exists():
        return False

    completed = run(
        ["git", "-C", str(cache_repo), "status", "--porcelain", "--", "skills"],
        capture_output=True,
        check=False,
    )
    return bool((completed.stdout or "").strip())


def analyze(project_root: Path) -> DriftAnalysis:
    cache_repo = project_root / ".cache" / "yida-skills"
    source_root = cache_repo / "skills"
    live_root = project_root / ".claude" / "skills"
    overrides_root = project_root / "skill-overrides"

    source_dirty = source_is_dirty(cache_repo)
    analysis = DriftAnalysis(source_dirty=source_dirty)

    source_files = list_files(source_root)
    live_files = list_files(live_root)
    override_files = list_files(overrides_root)
    sync_candidates: set[Path] = set()

    for relative_path in sorted(override_files):
        live_path = live_root / relative_path
        override_path = overrides_root / relative_path
        if not live_path.exists():
            analysis.missing_live_for_override.append(relative_path)
            continue
        if not files_equal(override_path, live_path):
            analysis.override_out_of_sync.append(relative_path)
            sync_candidates.add(relative_path)

    for relative_path in sorted(live_files):
        source_path = source_root / relative_path
        live_path = live_root / relative_path
        override_path = overrides_root / relative_path
        override_exists = relative_path in override_files

        source_exists = relative_path in source_files
        live_matches_source = source_exists and files_equal(live_path, source_path)

        if source_exists and live_matches_source:
            continue

        if not override_exists:
            if source_exists:
                analysis.missing_override.append(relative_path)
            else:
                analysis.live_only_without_override.append(relative_path)
            sync_candidates.add(relative_path)
            continue

        if not files_equal(override_path, live_path):
            sync_candidates.add(relative_path)

    if not source_dirty:
        for relative_path in sorted(override_files):
            live_path = live_root / relative_path
            source_path = source_root / relative_path
            override_path = overrides_root / relative_path
            if not live_path.exists() or relative_path not in source_files:
                continue
            if files_equal(override_path, live_path) and files_equal(live_path, source_path):
                analysis.stale_overrides.append(relative_path)
                analysis.prune_candidates.append(relative_path)

    analysis.sync_candidates = sorted(sync_candidates)
    return analysis


def print_paths(title: str, paths: list[Path]) -> None:
    if not paths:
        return
    print_section(title)
    for relative_path in paths:
        print(relative_path.as_posix())


def run_check(project_root: Path) -> int:
    analysis = analyze(project_root)

    print_section("Roots")
    print(f"Project root: {project_root}")
    print(f"Live skills: {project_root / '.claude' / 'skills'}")
    print(f"Install source: {project_root / '.cache' / 'yida-skills' / 'skills'}")
    print(f"Overrides: {project_root / 'skill-overrides'}")

    if analysis.source_dirty:
        print_section("Notice")
        print("The cached skills repo has local changes.")
        print("Stale override pruning is skipped until .cache/yida-skills is clean.")

    print_paths("Missing Overrides", analysis.missing_override)
    print_paths("Live-only Files Without Overrides", analysis.live_only_without_override)
    print_paths("Overrides Out Of Sync", analysis.override_out_of_sync)
    print_paths("Overrides Missing Live Targets", analysis.missing_live_for_override)
    print_paths("Stale Overrides", analysis.stale_overrides)

    print_section("Summary")
    print(f"Missing overrides: {len(analysis.missing_override)}")
    print(f"Live-only files without overrides: {len(analysis.live_only_without_override)}")
    print(f"Overrides out of sync: {len(analysis.override_out_of_sync)}")
    print(f"Overrides missing live targets: {len(analysis.missing_live_for_override)}")
    print(f"Stale overrides: {len(analysis.stale_overrides)}")

    if analysis.has_issues:
        print("\nRun `python3 scripts/manage_skill_overrides.py sync-from-claude` to sync tracked overrides.")
        return 1

    print("\nNo unmanaged .claude/skills drift found.")
    return 0


def sync_file(source_path: Path, target_path: Path) -> None:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(source_path.read_bytes())


def cleanup_empty_dirs(root: Path) -> None:
    if not root.exists():
        return
    for path in sorted((candidate for candidate in root.rglob("*") if candidate.is_dir()), reverse=True):
        if any(path.iterdir()):
            continue
        path.rmdir()


def run_sync(project_root: Path) -> int:
    analysis = analyze(project_root)
    live_root = project_root / ".claude" / "skills"
    overrides_root = project_root / "skill-overrides"

    ensure_dir(overrides_root)

    print_section("Sync Overrides")
    copied = 0
    for relative_path in analysis.sync_candidates:
        live_path = live_root / relative_path
        if not live_path.exists():
            continue
        sync_file(live_path, overrides_root / relative_path)
        copied += 1
        print(f"Synced {relative_path.as_posix()}")

    pruned = 0
    if analysis.source_dirty:
        print("Skipped stale override pruning because .cache/yida-skills has local changes")
    else:
        for relative_path in analysis.prune_candidates:
            override_path = overrides_root / relative_path
            if not override_path.exists():
                continue
            remove_path(override_path)
            pruned += 1
            print(f"Removed stale override {relative_path.as_posix()}")
        cleanup_empty_dirs(overrides_root)

    print_section("Summary")
    print(f"Synced override files: {copied}")
    print(f"Pruned stale overrides: {pruned}")

    return run_check(project_root)


def main() -> int:
    args = parse_args()
    if args.command == "check":
        return run_check(PROJECT_ROOT)
    if args.command == "sync-from-claude":
        return run_sync(PROJECT_ROOT)
    raise ValueError(f"Unsupported command: {args.command}")


if __name__ == "__main__":
    raise SystemExit(main())
