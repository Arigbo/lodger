#!/usr/bin/env bash
# Runs the Firebase CLI as the service account in $FIREBASE_SERVICE_ACCOUNT
# (the key's JSON), for cloud sessions and CI where nobody can `firebase login`.
#   scripts/firebase-sa.sh deploy --only firestore:rules
set -euo pipefail
if [ -z "${FIREBASE_SERVICE_ACCOUNT:-}" ]; then
  echo "FIREBASE_SERVICE_ACCOUNT is not set. Add the service-account JSON as an environment variable." >&2
  exit 1
fi
key_file="$(mktemp)"
trap 'rm -f "$key_file"' EXIT
chmod 600 "$key_file"
printf '%s' "$FIREBASE_SERVICE_ACCOUNT" > "$key_file"
project="$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).project_id || "")' "$key_file")"
export GOOGLE_APPLICATION_CREDENTIALS="$key_file"
cd "$(dirname "$0")/.."
exec npx firebase "$@" --project "${FIREBASE_PROJECT:-${project:-studio-2267792175-c3d0d}}" --non-interactive
