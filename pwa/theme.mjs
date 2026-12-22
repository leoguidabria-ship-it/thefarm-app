// Los colores que el sistema pide fuera de la app (manifiesto, barra del navegador, fondo de los íconos) salen de
// src/index.css, el único lugar con colores (C24). Lo usan pwa/plugin.ts, scripts/icons.mjs y evals/pwa-dist.mjs.
import { readFileSync } from 'node:fs'

/** El valor de `--background` en claro y en oscuro. */
export function backgrounds() {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const values = [...css.matchAll(/--background:\s*([^;]+);/g)].map((m) => m[1].trim())
  if (values.length !== 2) throw new Error(`src/index.css tiene ${values.length} --background y van dos: claro y oscuro`)
  return { light: values[0], dark: values[1] }
}
