import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Each file boots its own database; migrations take a few seconds in WASM.
    testTimeout: 30_000,
    hookTimeout: 120_000,
    // The optional real-Postgres driver shares one connection per file.
    fileParallelism: false,
  },
});
