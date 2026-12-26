import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 15_000,
  fullyParallel: true,
  workers: 2,
  use: { baseURL: 'http://localhost:4173/my-wardrobe/', viewport: { width: 390, height: 844 } },
  // Built without Supabase settings, so the tests run in local mode and touch no real data.
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    port: 4173,
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
})
