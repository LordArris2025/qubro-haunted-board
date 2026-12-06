import { defineConfig } from 'vitest/config';

// Tests live next to the code in src/. Compiled copies under dist/ are ignored.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['dist/**', 'node_modules/**'],
  },
});
