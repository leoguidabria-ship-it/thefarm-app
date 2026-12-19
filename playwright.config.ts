import { defineConfig } from '@playwright/test'

// Los flujos corren contra la app compilada para el emulador, que tiene que estar prendido: usar
// `npm run test:e2e`, que lo levanta y lo apaga. El proyecto «celular» es el de la spec 002 (375 × 812,
// sin cambios); «computadora» suma los flujos K y la revisión de accesibilidad de la spec 003;
// «compartido», los flujos S entre dos equipos de la spec 004.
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
    { name: 'compartido', testMatch: 'compartido.spec.ts' },
  ],
  webServer: {
    command: 'npm run build:emulator && npx vite preview --outDir dist-emulator --port 4173 --strictPort',
    // Como si existiera un .env.local con el proyecto real: no puede terminar en la app de pruebas (C39).
    env: { VITE_FIREBASE_PROJECT_ID: 'proyecto-real-de-mentira', VITE_FIREBASE_API_KEY: 'clave-real-de-mentira' },
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
