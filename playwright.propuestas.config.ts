import { defineConfig } from '@playwright/test'

// `npm run propuestas`: genera la página de comparación de la fase A de la spec 003
// (docs/design/AAAA-MM-DD-propuestas/). No es una prueba: saca las 36 capturas y escribe el HTML.
export default defineConfig({
  testDir: 'scripts/propuestas',
  // No se llama *.spec.ts para que Vitest no lo tome como prueba.
  testMatch: 'propuestas.gen.ts',
  workers: 1,
  timeout: 300_000,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:4173',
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
