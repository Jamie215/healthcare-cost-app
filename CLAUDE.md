@AGENTS.md

## Claude Code only

AGENTS.md holds the rules for every AI coding tool. These notes are about
Claude Code features that other tools don't have.

- **Skill** `add-screen` (`.claude/skills/`): the checklist for new screens
  and forms.
- **Hooks** (`.claude/settings.json`, scripts in `.claude/hooks/`): edits to
  `prototype/` are blocked, `git push` to `main` is blocked, and Prettier runs
  on each edited file.
- **Permissions:** lint, typecheck, test and build commands run without a
  permission prompt.
