// Qué foto lleva cada menú. Puro: los archivos los pone `src/components/MenuPhoto.tsx`.

/** El lado más largo de la foto propia que se guarda, en píxeles. */
export const MENU_PHOTO_SIDE = 1000
/** La foto propia, como texto, mide menos que esto: viaja adentro del menú. */
export const MENU_PHOTO_MAX = 120_000

export type StockPhoto = 'milanesa' | 'salchichas' | 'costillar' | 'pizza' | 'asado' | 'empanadas' | 'picada' | 'pastas' | 'budin' | 'muffins'

const WORDS: [StockPhoto, RegExp][] = [
  ['milanesa', /\b(milanesas?|panko|napolitanas?)\b/],
  ['salchichas', /\b(frankfurters?|salchichas?|panchos?|choripan(es)?)\b/],
  ['costillar', /\b(costillar(es)?|costillas?|cordero)\b/],
  ['pizza', /\b(pizzas?|pizzetas?)\b/],
  ['asado', /\b(asados?|parrillada|ternera|vacio|matambre|entrana)\b/],
  ['empanadas', /\bempanadas?\b/],
  ['picada', /\b(picadas?|salames?|quesos?|fiambres?)\b/],
  ['pastas', /\b(pastas?|sorrentinos?|ravioles?|noquis|fideos|tallarines|lasagna|lasana|canelones|spaghetti)\b/],
  ['budin', /\bbudin(es|citos?)?\b/],
  ['muffins', /\b(muff?ins?|magdalenas?|madalenas?)\b/],
]

/** La foto de la app que le toca a un título: la de la primera comida que nombra. Null si no conoce ninguna. */
export function stockPhoto(title: string | undefined): StockPhoto | null {
  const text = (title ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const found = WORDS.map(([photo, words]) => ({ photo, at: text.search(words) })).filter((f) => f.at >= 0)
  return found.sort((a, b) => a.at - b.at)[0]?.photo ?? null
}

/** Las medidas de una imagen achicada para que su lado más largo sea `side`. Nunca la agranda. */
export function fitInside(width: number, height: number, side: number): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= side) return { width, height }
  return { width: Math.max(1, Math.round((width * side) / longest)), height: Math.max(1, Math.round((height * side) / longest)) }
}
