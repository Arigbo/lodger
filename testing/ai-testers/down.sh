#!/usr/bin/env bash
# Stops everything up.sh started. Run save-state.sh first: it exports and saves today's data.
#   down.sh          stop everything
#   down.sh driver   stop only the browser driver (writes the testers' videos)
set -uo pipefail
cd "$(dirname "$0")/../.."
STATE=testing/ai-testers/state
# Stop each process and everything it started (npx -> node -> java / next-server).
kill_tree() { local child; for child in $(pgrep -P "$1"); do kill_tree "$child"; done; kill "$1" 2>/dev/null; }
# The driver writes the testers' videos as it closes, so ask it to stop and
# give it time, rather than killing its browser underneath it.
if [ -f "$STATE/driver.pid" ]; then
  for pid in $(cat "$STATE/driver.pid"); do
    kill "$pid" 2>/dev/null
    for _ in $(seq 1 120); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
  done
fi
if [ "${1:-}" = "driver" ]; then
  [ -f "$STATE/driver.pid" ] && for pid in $(cat "$STATE/driver.pid"); do kill_tree "$pid"; done
  rm -f "$STATE/driver.pid"
  echo "Driver stopped; videos written."
  exit 0
fi
for name in driver app emulators; do
  if [ -f "$STATE/$name.pid" ]; then
    for pid in $(cat "$STATE/$name.pid"); do kill_tree "$pid"; done
    rm -f "$STATE/$name.pid"
  fi
done
echo "Stopped."
