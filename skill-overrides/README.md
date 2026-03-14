# Local Skill Overrides

This directory is the tracked source of truth for project-specific Yida skill changes.

- Mirror paths relative to `.claude/skills/`
- Edit files here instead of editing `.claude/skills/` and `.cache/yida-skills/skills/` twice
- `scripts/install_skills.py` installs upstream skills first, then overlays files from this directory
- Use `python3 scripts/manage_skill_overrides.py check` to detect `.claude/skills` drift that is not tracked here
- Use `python3 scripts/manage_skill_overrides.py sync-from-claude` to copy current `.claude/skills` changes into this directory
- When `.cache/yida-skills` is dirty, stale override pruning is skipped on purpose to avoid deleting still-needed tracked files

Example:

```text
skill-overrides/
├── shared/yida-runtime.js
└── yida-server-auth/SKILL.md
```
