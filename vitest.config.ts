import { defineConfig } from 'vitest/config';

// Vitest runs the pure-core compatibility tests. The core never touches the
// DOM, so no jsdom environment is needed — node provides Web Crypto natively.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
