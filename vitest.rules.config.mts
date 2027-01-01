import { defineConfig } from "vitest/config";

/**
 * Firestore security rules tests. They need the Firestore emulator, so they
 * are kept out of the normal `npm test` run: use `npm run test:rules`, which
 * starts the emulator, runs these and stops it.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    testTimeout: 20_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
