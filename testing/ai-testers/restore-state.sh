#!/usr/bin/env bash
# Restores the tester state saved by save-state.sh into testing/ai-testers/state.
set -euo pipefail
cd "$(dirname "$0")/../.."
BRANCH=claude/ai-testers-state
STATE=testing/ai-testers/state
mkdir -p "$STATE"
if git fetch -q origin "$BRANCH" 2>/dev/null; then
  rm -rf "$STATE/emulator" "$STATE/sessions"
  git archive FETCH_HEAD | tar -x -C "$STATE"
  echo "Restored state after day $(cat "$STATE/day.txt")"
else
  echo "No saved state yet; starting fresh."
fi
