import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { installable } from './pwa/plugin.ts'
import { linkPreview } from './pwa/preview.ts'

const REQUIRED = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']

/**
 * En Vercel (`VERCEL=1`, que pone Vercel en cada compilación) corta la compilación si falta una variable de Firebase
 * o si es la de pruebas. En una computadora no hace nada: ahí compilar sin configuración está permitido.
 */
function publishableOnly(): Plugin {
  return {
    name: 'publishable-only',
    apply: 'build',
    config(_, { mode }) {
      if (process.env.VERCEL !== '1') return
      if (mode !== 'production') throw new Error(`En Vercel solo se compila la versión publicable, no «${mode}»`)
      const env = loadEnv(mode, import.meta.dirname, 'VITE_FIREBASE_')
      const missing = REQUIRED.filter((name) => !env[name]?.trim())
      const quoted = REQUIRED.filter((name) => /["'\s]/.test(env[name]?.trim() ?? ''))
      if (missing.length) {
        throw new Error(`Faltan variables de compilación: ${missing.join(', ')}. Se cargan en Vercel: Settings > Environment Variables, solo para Production (docs/publicacion.md)`)
      }
      if (quoted.length) throw new Error(`Variables con comillas o espacios de más: ${quoted.join(', ')}`)
    },
  }
}

export default defineConfig({
  plugins: [publishableOnly(), react(), tailwindcss(), linkPreview(), installable()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { exclude: ['e2e/**', 'node_modules/**', 'dist/**', 'dist-emulator/**', '.worktrees/**'] },
})
