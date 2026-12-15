import { defineConfig } from '@playwright/test'

// Los flujos corren contra la app compilada, en pantalla de celular (375 × 812).
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 375, height: 812 },
    browserName: 'chromium',
    locale: 'es-AR',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
