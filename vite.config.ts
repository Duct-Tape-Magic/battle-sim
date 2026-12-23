import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offline } from './tools/offline.ts'

export default defineConfig({
  // Relative asset paths, so the built site works under any folder
  // (for example https://<user>.github.io/<repo>/) without extra settings.
  base: './',
  plugins: [react(), offline()],
  build: {
    target: 'es2022',
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
