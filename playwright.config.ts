import { defineConfig } from '@playwright/test'

// Los flujos corren contra la app compilada. El proyecto «celular» es el de la spec 002 (375 × 812,
// sin cambios); «computadora» suma los flujos K y la revisión de accesibilidad de la spec 003.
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
  projects: [
    { name: 'celular', testMatch: 'flujos.spec.ts' },
    { name: 'computadora', testMatch: ['computadora.spec.ts', 'accesibilidad.spec.ts'], use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
