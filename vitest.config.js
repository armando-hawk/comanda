import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    pool: 'threads',
    testTimeout: 15000,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
  poolOptions: { threads: { singleThread: true } },
})
