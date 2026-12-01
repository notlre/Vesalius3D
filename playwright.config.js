import { defineConfig } from '@playwright/test'
import { env } from 'node:process'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  retries: 0,
  timeout: 30000,
  globalTimeout: 300000,
  use: {
    baseURL: 'http://127.0.0.1:5181',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    command: 'npm run dev -- --host 127.0.0.1 --port 5181 --strictPort',
    url: 'http://127.0.0.1:5181',
    timeout: 30000,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: env.VITE_SUPABASE_URL || 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY || 'test-anon-key',
    },
  },
})
