#!/usr/bin/env bash
# Starts the tester browser driver against the LIVE site (no emulators, no local
# app): testers create real accounts and data on the real Firebase project.
# Remove everything they made with: node scripts/remove-tester-data.mjs --yes
set -euo pipefail
cd "$(dirname "$0")/../.."
STATE=testing/ai-testers/state
mkdir -p "$STATE/logs" "$STATE/sessions"
# Optional: AI_TESTERS_BYPASS_HEADER="x-name: secret" matching a Vercel firewall
# bypass rule (keep the value out of the repo, e.g. in state/bypass-header).
[ -z "${AI_TESTERS_BYPASS_HEADER:-}" ] && [ -f "$STATE/bypass-header" ] && export AI_TESTERS_BYPASS_HEADER="$(cat "$STATE/bypass-header")"
export AI_TESTERS_APP_URL="${AI_TESTERS_APP_URL:-https://lodger-ancient.vercel.app}"
curl -s -o /dev/null --max-time 20 -w '' "$AI_TESTERS_APP_URL/" || { echo "Can't reach $AI_TESTERS_APP_URL"; exit 1; }
nohup node testing/ai-testers/browser.mjs serve > "$STATE/logs/driver.log" 2>&1 &
echo $! > "$STATE/driver.pid"
sleep 2
echo "Testers will use the live site $AI_TESTERS_APP_URL, day $(cat "$STATE/day.txt" 2>/dev/null || echo 1)"
