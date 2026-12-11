#!/usr/bin/env bash
# Claude Code hook (PostToolUse, Edit/Write): run Prettier on the edited file,
# so `format:check` in CI passes without a separate formatting step.
# Uses the project's own Prettier (node_modules). Never blocks: always exits 0.

PRETTIER_ROOT='.'   # folder with package.json, relative to the repo

input=$(cat)
command -v jq >/dev/null 2>&1 || exit 0
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty' 2>/dev/null)
[ -n "$file" ] && [ -f "$file" ] || exit 0

repo=${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}
root="$repo/$PRETTIER_ROOT"; root=${root%/.}; root=${root%/}
case "$file" in "$root"/*) ;; *) exit 0 ;; esac
case "$file" in */node_modules/*) exit 0 ;; esac
prettier="$root/node_modules/.bin/prettier"
[ -x "$prettier" ] || exit 0

(cd "$root" && "$prettier" --write --ignore-unknown --log-level warn "$file") >&2 || true
exit 0
