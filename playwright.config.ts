import { defineConfig } from '@playwright/test'

// La entrada (spec 005) tapa la app en el celular la primera vez del día. Las pruebas que ya existen
// arrancan con la entrada vista, y esto es lo único que lo hace: un solo lugar, solo en las pruebas.
// Se guarda la fecha de MAÑANA: la app trata una fecha de hoy o futura como vista, y así la medianoche
// a mitad de una corrida no la hace reaparecer. Las pruebas W, que miran la entrada, parten de cero.
const manana = new Date(Date.now() + 24 * 3600 * 1000)
const ENTRADA_VISTA = [manana.getFullYear(), String(manana.getMonth() + 1).padStart(2, '0'), String(manana.getDate()).padStart(2, '0')].join('-')

// Los flujos corren contra la app compilada para el emulador, que tiene que estar prendido: usar
// `npm run test:e2e`, que lo levanta y lo apaga. El proyecto «celular» es el de la spec 002 (375 × 812,
// sin cambios); «computadora» suma los flujos K y la revisión de accesibilidad de la spec 003;
// «compartido», los flujos S entre dos equipos de la spec 004; «entrada», los flujos W de la spec 005;
// «actividad», los flujos N de la spec 006; «instalar», los flujos P de la spec 006, parte B, y «tablero», los flujos T
// de la spec 007 (el de sin señal, T19, va en «instalar»), y «fotos», los flujos J de la spec 009.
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
    // La app no se guarda en el navegador de las pruebas: ninguna puede pasar con archivos viejos. Solo «instalar» lo
    // prende, que es lo que prueba, y «entrada», para ver que la animación sigue igual con la app guardada (C80).
    serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'lagranja/entrada', value: ENTRADA_VISTA }] }] },
  },
  projects: [
    { name: 'celular', testMatch: 'flujos.spec.ts' },
    { name: 'computadora', testMatch: ['computadora.spec.ts', 'accesibilidad.spec.ts'], use: { viewport: { width: 1280, height: 800 } } },
    { name: 'compartido', testMatch: 'compartido.spec.ts' },
    { name: 'actividad', testMatch: 'actividad.spec.ts' },
    { name: 'tablero', testMatch: 'tablero.spec.ts' },
    { name: 'entrada', testMatch: 'entrada.spec.ts', use: { storageState: { cookies: [], origins: [] }, serviceWorkers: 'allow' } },
    { name: 'instalar', testMatch: 'instalar.spec.ts', use: { serviceWorkers: 'allow' } },
    { name: 'fotos', testMatch: 'fotos.spec.ts' },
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
