import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['tests/unit/**/*.test.{ts,js}'],
    environment: 'node',
    // The tests copied from the Vue app (tests/unit/fields) use describe/it/expect
    // without importing them, as the Vue app's Vitest setup allows.
    globals: true,
  },
})
