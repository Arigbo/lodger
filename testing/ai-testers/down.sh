#!/usr/bin/env bash
# Stops everything up.sh started. Run save-state.sh first: it exports and saves today's data.
set -uo pipefail
cd "$(dirname "$0")/../.."
STATE=testing/ai-testers/state
# Stop each process and everything it started (npx -> node -> java / next-server).
kill_tree() { local child; for child in $(pgrep -P "$1"); do kill_tree "$child"; done; kill "$1" 2>/dev/null; }
for name in driver app emulators; do
  if [ -f "$STATE/$name.pid" ]; then
    for pid in $(cat "$STATE/$name.pid"); do kill_tree "$pid"; done
    rm -f "$STATE/$name.pid"
  fi
done
echo "Stopped."
