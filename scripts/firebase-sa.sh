#!/usr/bin/env bash
# Runs the Firebase CLI as a service account, for cloud sessions and CI where
# nobody can `firebase login`. Reads the key the same way the app does:
#   FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (+ FIREBASE_PROJECT_ID), or
#   FIREBASE_SERVICE_ACCOUNT holding the key's JSON (or that JSON base64-encoded).
#   scripts/firebase-sa.sh deploy --only firestore:rules
set -euo pipefail
key_file="$(mktemp)"
trap 'rm -f "$key_file"' EXIT
chmod 600 "$key_file"
node - "$key_file" <<'JS'
const fs = require('fs');
const out = process.argv[2];
const unquote = (v) => (v || '').trim().replace(/^(['"])([\s\S]*)\1$/, '$2');
let key = null;
const raw = unquote(process.env.FIREBASE_SERVICE_ACCOUNT);
if (raw) {
  for (const text of [raw, Buffer.from(raw, 'base64').toString('utf8')]) {
    try { key = JSON.parse(text); break; } catch {}
  }
  if (!key) console.error('FIREBASE_SERVICE_ACCOUNT is set but is not valid JSON (or base64 JSON); trying the separate variables.');
}
if (!key && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
  key = {
    type: 'service_account',
    project_id: unquote(process.env.FIREBASE_PROJECT_ID) || 'studio-2267792175-c3d0d',
    client_email: unquote(process.env.FIREBASE_CLIENT_EMAIL),
    private_key: unquote(process.env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, '\n'),
    token_uri: 'https://oauth2.googleapis.com/token',
  };
}
if (!key) {
  console.error('No Firebase service-account key found. Set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (and FIREBASE_PROJECT_ID) in the environment.');
  process.exit(1);
}
if (!String(key.private_key || '').includes('BEGIN PRIVATE KEY')) {
  console.error('The private key does not look right: it should start with -----BEGIN PRIVATE KEY-----.');
  process.exit(1);
}
fs.writeFileSync(out, JSON.stringify(key), { mode: 0o600 });
console.error(`Using service account ${key.client_email} on project ${key.project_id}.`);
JS
project="$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).project_id)' "$key_file")"
export GOOGLE_APPLICATION_CREDENTIALS="$key_file"
cd "$(dirname "$0")/.."
exec npx firebase "$@" --project "${FIREBASE_PROJECT:-$project}" --non-interactive
