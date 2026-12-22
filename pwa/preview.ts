// La imagen de la vista previa del enlace (spec 007, D9). WhatsApp pide la dirección completa, y la dirección publicada
// no se escribe en el repositorio: se toma al compilar de `VERCEL_PROJECT_PRODUCTION_URL`, que Vercel pone sin
// `https://`. Sin esa variable, la página sale sin imagen y la compilación no falla.
import type { Plugin } from 'vite'

export function linkPreview(): Plugin {
  return {
    name: 'link-preview',
    transformIndexHtml() {
      const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')
      if (!host) return []
      const meta = (property: string, content: string) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })
      return [meta('og:image', `https://${host}/og.png`), meta('og:image:type', 'image/png'), meta('og:image:width', '1200'), meta('og:image:height', '630'), meta('og:image:alt', 'La Granja, new year weekend')]
    },
  }
}
