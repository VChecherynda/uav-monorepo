import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    clearMocks: true,
    environment: 'node',
    include: ['**/*.integration.test.ts'],
    env: { JWT_SECRET: 'test-secret' },
  },
});
