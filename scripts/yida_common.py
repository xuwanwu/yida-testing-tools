from __future__ import annotations

import os
import shutil
import stat
import subprocess
from pathlib import Path
from typing import Iterable

ROOT_MARKERS = ("README.md", ".git")
SKILL_PREFIX = "yida-"


def find_project_root(start: Path) -> Path:
    current = start.resolve()
    if current.is_file():
        current = current.parent
    while True:
        if any((current / marker).exists() for marker in ROOT_MARKERS):
            return current
        parent = current.parent
        if parent == current:
            return start.resolve() if start.exists() else current
        current = parent


def command_candidates(command: str) -> list[str]:
    if os.name != "nt" or Path(command).suffix:
        return [command]
    return [command, f"{command}.cmd", f"{command}.exe", f"{command}.bat"]


def resolve_command(command: str) -> str:
    resolved = which(command_candidates(command))
    return resolved or command


def run(
    args: list[str],
    cwd: Path | None = None,
    capture_output: bool = False,
    check: bool = True,
) -> subprocess.CompletedProcess[str]:
    command = list(args)
    if command:
        command[0] = resolve_command(command[0])
    return subprocess.run(
        command,
        cwd=str(cwd) if cwd else None,
        check=check,
        text=True,
        capture_output=capture_output,
    )


def ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def parse_version(text: str) -> tuple[int, ...]:
    version = text.strip().lstrip("vV")
    numeric = []
    for part in version.split("."):
        digits = ""
        for char in part:
            if char.isdigit():
                digits += char
            else:
                break
        if not digits:
            break
        numeric.append(int(digits))
    return tuple(numeric)


def list_skill_dirs(skills_root: Path) -> list[Path]:
    if not skills_root.exists():
        return []
    return sorted(
        [
            path
            for path in skills_root.iterdir()
            if path.is_dir() and path.name.startswith(SKILL_PREFIX)
        ],
        key=lambda item: item.name,
    )


def is_reparse_point(path: Path) -> bool:
    try:
        attributes = os.lstat(path).st_file_attributes
    except (AttributeError, FileNotFoundError, OSError):
        return path.is_symlink()
    return bool(attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def remove_path(path: Path) -> None:
    if not path.exists() and not path.is_symlink():
        return
    if path.is_file() or path.is_symlink():
        path.unlink()
        return
    if is_reparse_point(path):
        os.rmdir(path)
        return
    shutil.rmtree(path)


def replace_directory(src: Path, dst: Path) -> None:
    remove_path(dst)
    shutil.copytree(src, dst)


def overlay_directory(src: Path, dst: Path) -> list[Path]:
    copied: list[Path] = []
    if not src.exists():
        return copied

    for path in sorted(src.rglob("*")):
        relative_path = path.relative_to(src)
        target = dst / relative_path
        if path.is_dir():
            if target.exists() and not target.is_dir():
                remove_path(target)
            target.mkdir(parents=True, exist_ok=True)
            continue

        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and target.is_dir():
            remove_path(target)
        shutil.copy2(path, target)
        copied.append(relative_path)

    return copied


def print_section(title: str) -> None:
    print(f"\n== {title} ==")


def which(candidates: Iterable[str]) -> str | None:
    for candidate in candidates:
        resolved = shutil.which(candidate)
        if resolved:
            return resolved
    return None
