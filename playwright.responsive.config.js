import { defineConfig } from '@playwright/test'
import { env } from 'node:process'

export default defineConfig({
  testDir: './tests/browser',
  testMatch: 'responsive-explore.spec.js',
  workers: 1,
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:5182', channel: 'chrome', headless: true },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5182 --strictPort',
    url: 'http://127.0.0.1:5182',
    timeout: 30000,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: env.VITE_SUPABASE_URL || 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY || 'test-anon-key',
    },
  },
})
