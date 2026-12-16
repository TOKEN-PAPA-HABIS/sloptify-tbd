#!/bin/bash
# PreToolUse guardrail for Claude Code (from the git-guardrails-claude-code skill,
# customised: feature-branch pushes are allowed so agents can open PRs).

INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

DANGEROUS_PATTERNS=(
  "git push.*([[:space:]]|:)(main|master)([[:space:]]|$)"
  "push.*--force([[:space:]]|$)"
  "push.*[[:space:]]-f([[:space:]]|$)"
  "push.*--mirror"
  "push.*--delete"
  "git reset --hard"
  "git clean -[a-zA-Z]*f"
  "git branch -D"
  "git checkout \.($|[[:space:]])"
  "git restore \.($|[[:space:]])"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if echo "$COMMAND" | grep -qE "$pattern"; then
    echo "BLOCKED: '$COMMAND' matches dangerous pattern '$pattern'. The user has prevented you from doing this." >&2
    exit 2
  fi
done

exit 0
