#!/usr/bin/env bash
# Saves today's test data (so tomorrow continues from it) and stops everything up.sh started.
set -uo pipefail
cd "$(dirname "$0")/../.."
STATE=testing/ai-testers/state
npx firebase emulators:export "$STATE/emulator" --project demo-lodger --force > "$STATE/logs/export.log" 2>&1 \
  && echo "Saved test data to $STATE/emulator" || echo "Export failed, see $STATE/logs/export.log"
for name in driver app emulators; do
  if [ -f "$STATE/$name.pid" ]; then
    pid=$(cat "$STATE/$name.pid")
    pkill -TERM -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null
    rm -f "$STATE/$name.pid"
  fi
done
echo "Stopped."
