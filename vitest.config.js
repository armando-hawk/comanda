import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    pool: 'threads',
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
  poolOptions: { threads: { singleThread: true } },
})
