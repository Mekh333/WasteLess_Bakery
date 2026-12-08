import { defineConfig } from '@playwright/test'

const executablePath = process.env.CHROMIUM_PATH
const servers = [
  { command: 'npm run dev -- --port 5173 --strictPort', url: 'http://127.0.0.1:5173', env: { VITE_DATA_MODE: 'demo' } }
]
if (process.env.FIRESTORE_EMULATOR_HOST || process.env.TEST_FIREBASE === '1') {
  servers.push({ command: 'npm run dev -- --port 5174 --strictPort', url: 'http://127.0.0.1:5174', env: { VITE_DATA_MODE: 'emulator' } })
}

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.js',
  timeout: 40000,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    launchOptions: executablePath ? { executablePath } : {},
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  webServer: servers
})
