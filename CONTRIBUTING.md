# Contributing to OpenYiDA

Welcome! We're excited that you're interested in contributing. Please read this guide to get started.

## Ways to Contribute

- **Report bugs** - Open an issue with details about the problem
- **Suggest features** - Share your ideas in the issue tracker
- **Improve documentation** - Help make the docs clearer and more complete
- **Add new skills** - Extend the skill package for more capabilities
- **Submit code changes** - Fix bugs or add new features

## Development Setup

```bash
# Fork and clone the repository
git clone git@github.com:your-username/openyida.git
cd openyida

# Install dependencies
pip install playwright && playwright install chromium
cp config.local.example.json config.local.json
cd .claude/skills/yida-publish-page/scripts && npm install
```

Skill customizations that should survive reinstall belong in `skill-overrides/`.
The installer copies upstream skills into `.claude/skills` first, then overlays files from `skill-overrides/`.
Run `python3 scripts/manage_skill_overrides.py check` before committing skill edits, and use `sync-from-claude` if you changed `.claude/skills` directly.
Run `python3 scripts/yida_skill_regression.py` before shipping skill changes if you want a read-only live regression pass against the current project environment.

## Submitting Changes

1. Create a feature branch: `git checkout -b feature/your-feature`
2. Make your changes and commit: `git commit -m "Add your feature"`
3. Push to your fork: `git push origin feature/your-feature`
4. Open a Pull Request

## Code Style

- Follow existing code conventions in the project
- Keep changes focused and minimal
- Write clear commit messages

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
