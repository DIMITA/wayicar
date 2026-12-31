import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': `${import.meta.dirname}/src` } },
  oxc: { jsx: { runtime: 'automatic' } },
  test: { include: ['test/unit/**/*.test.{ts,tsx}'] },
});
