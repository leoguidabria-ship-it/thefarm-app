// A qué proyecto habla la app. Se decide al compilar: `--mode emulator` apunta siempre al emulador, con
// un proyecto `demo-…` que no puede alcanzar servicios reales, y ni mira las variables de entorno. Las
// demás compilaciones leen VITE_FIREBASE_* (ver .env.example) y no incluyen la dirección del emulador.
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, signInAnonymously, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'

const EMULATOR = import.meta.env.MODE === 'emulator'

const options: FirebaseOptions = EMULATOR
  ? { apiKey: 'demo', projectId: 'demo-lagranja', appId: 'demo' }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }

/** Falso si se compiló sin completar las variables. */
export const isConfigured = Boolean(options.apiKey && options.projectId && options.appId)

export interface Backend {
  auth: Auth
  db: Firestore
}

export function connect(): Backend {
  const app = initializeApp(options)
  // Sin `popupRedirectResolver`: el acceso anónimo no abre ventanas y así no se trae código de terceros.
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  })
  if (EMULATOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  return { auth, db }
}

const RETRY_MS = 5_000

/**
 * Se resuelve cuando este equipo tiene sesión. Si ya la tenía, alcanza con lo guardado en el equipo: no
 * espera a internet. Si nunca la tuvo, reintenta hasta lograrla; `onTrouble` avisa en cada intento fallido.
 *
 * Firestore guarda lo pendiente de subir por usuario: nada se escribe antes de esto, o quedaría anotado
 * a nombre de nadie y no subiría nunca.
 */
export async function signIn(auth: Auth, onTrouble: () => void): Promise<void> {
  await auth.authStateReady()
  while (!auth.currentUser) {
    try {
      await signInAnonymously(auth)
    } catch (error) {
      console.error('No se pudo iniciar la sesión', error)
      onTrouble()
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, RETRY_MS)
        function done() {
          clearTimeout(timer)
          window.removeEventListener('online', done)
          resolve()
        }
        window.addEventListener('online', done)
      })
    }
  }
}
