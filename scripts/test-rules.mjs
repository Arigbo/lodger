/**
 * Runs the Firestore security rules tests (tests/rules) against the local
 * Firestore emulator: starts it, runs them, stops it.
 *
 *   npm run test:rules
 *
 * firebase.json's hosting section uses the web frameworks integration, which
 * the CLI only reads with that experiment on, so it is enabled here.
 */
import { spawnSync } from 'node:child_process';

const result = spawnSync(
  'npx',
  ['firebase', 'emulators:exec', '--only', 'firestore', '--project', 'demo-lodger-rules', 'npx vitest run --config vitest.rules.config.mts'],
  { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, FIREBASE_CLI_EXPERIMENTS: 'webframeworks' } },
);
process.exit(result.status ?? 1);
