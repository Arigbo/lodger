#!/usr/bin/env bash
# Starts the private test copy for a day of AI testing: Firebase emulators
# (restoring yesterday's data), a production build of the app against them,
# and the tester browser driver. Run from the repository root.
set -euo pipefail
cd "$(dirname "$0")/../.."
STATE=testing/ai-testers/state
mkdir -p "$STATE/logs" "$STATE/sessions"
export NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199 \
  GCLOUD_PROJECT=demo-lodger NEXT_PUBLIC_MEDIA_PROVIDER=firebase NEXT_TELEMETRY_DISABLED=1

wait_for() { for _ in $(seq 1 90); do curl -s -o /dev/null --max-time 2 "$1" && return 0; sleep 2; done; echo "Timed out waiting for $1"; exit 1; }

IMPORT=()
[ -d "$STATE/emulator" ] && IMPORT=(--import "$STATE/emulator")
FIREBASE_CLI_EXPERIMENTS=webframeworks nohup npx firebase emulators:start --only auth,firestore,storage \
  --project demo-lodger "${IMPORT[@]}" > "$STATE/logs/emulators.log" 2>&1 &
echo $! > "$STATE/emulators.pid"
wait_for http://127.0.0.1:8080
wait_for http://127.0.0.1:9099
if [ ${#IMPORT[@]} -eq 0 ]; then
  sleep 3
  node scripts/seed-emulator.mjs || { sleep 5; node scripts/seed-emulator.mjs; }
fi

# Build after the data is in place: the browse page is pre-built from it.
rm -rf .next/cache  # no listing data left over from earlier runs
npx next build > "$STATE/logs/build.log" 2>&1
nohup npx next start > "$STATE/logs/app.log" 2>&1 &
echo $! > "$STATE/app.pid"
wait_for http://localhost:3000/faq

nohup node testing/ai-testers/browser.mjs serve > "$STATE/logs/driver.log" 2>&1 &
echo $! > "$STATE/driver.pid"
sleep 2
echo "Test copy is up: site http://localhost:3000, day $(cat "$STATE/day.txt" 2>/dev/null || echo 1)"
