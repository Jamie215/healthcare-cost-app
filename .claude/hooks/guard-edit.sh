#!/usr/bin/env bash
# Claude Code hook (PreToolUse, Edit/Write): keep prototype/ read-only.
#
# prototype/ is the original browser mockup, kept as reference material only
# (AGENTS.md, "This project"). Build in src/ instead.
# Exit 2 blocks the edit; stderr is shown to Claude.

input=$(cat)
if command -v jq >/dev/null 2>&1; then
  file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' 2>/dev/null)
else
  # No jq: pull "file_path" out of the JSON with grep/sed.
  file=$(printf '%s' "$input" | grep -o '"\(file_path\|notebook_path\)"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*:[[:space:]]*"//; s/"$//')
fi

root=${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}
case "$file" in
  "$root"/prototype/*|prototype/*)
    echo "Blocked by .claude/hooks/guard-edit.sh: prototype/ is reference material only and must not be edited. Build the feature in src/ (see AGENTS.md)." >&2
    exit 2 ;;
esac
exit 0
