#!/usr/bin/env bash
# Saves the tester state (test data, logins, diaries, feedback, reports and
# timeline logs, but not the bulky screenshots, which each day's timeline page
# already holds) to the claude/ai-testers-state branch.
set -euo pipefail
cd "$(dirname "$0")/../.."
REPO=$(pwd)
BRANCH=claude/ai-testers-state
STATE=testing/ai-testers/state
WT=$(mktemp -d)
if git fetch -q origin "$BRANCH" 2>/dev/null; then
  git worktree add -q --detach "$WT" FETCH_HEAD
else
  git worktree add -q --detach "$WT" HEAD
  (cd "$WT" && git checkout -q --orphan "$BRANCH" && git rm -rq --cached . && find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +)
fi
(cd "$WT" && find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +)
cp "$STATE/day.txt" "$WT/"
for d in emulator sessions personas reports; do [ -d "$STATE/$d" ] && cp -r "$STATE/$d" "$WT/"; done
[ -f "$STATE/links.json" ] && cp "$STATE/links.json" "$WT/"
[ -d "$STATE/timeline" ] && (cd "$STATE" && find timeline -name '*.jsonl' -exec cp --parents {} "$WT/" \;)
cat > "$WT/README.md" <<'MD'
# AI tester state (not code)

Saved test data for the 10-day AI tester group in `testing/ai-testers` on the
main code branches: emulator export, tester browser logins (test copy only),
diaries, daily feedback, reports and timeline logs. Restore with
`testing/ai-testers/restore-state.sh`. Never merge this branch.
MD
cd "$WT"
git add -A
git -c user.name="$(git -C "$REPO" config user.name || echo Claude)" -c user.email="$(git -C "$REPO" config user.email || echo noreply@anthropic.com)" \
  commit -q -m "AI tester state after day $(cat day.txt)" || echo "Nothing new to save."
for i in 1 2 3 4; do git push -q origin "HEAD:refs/heads/$BRANCH" && break; sleep $((i * 2)); done
cd "$REPO"
git worktree remove --force "$WT"
echo "Saved state for day $(cat "$STATE/day.txt") to $BRANCH"
