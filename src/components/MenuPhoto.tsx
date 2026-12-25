import { useState } from 'react'
import asado from '@/assets/menus/asado.webp'
import costillar from '@/assets/menus/costillar.webp'
import empanadas from '@/assets/menus/empanadas.webp'
import milanesa from '@/assets/menus/milanesa.webp'
import pastas from '@/assets/menus/pastas.webp'
import picada from '@/assets/menus/picada.webp'
import pizza from '@/assets/menus/pizza.webp'
import salchichas from '@/assets/menus/salchichas.webp'
import { shownPhoto } from '@/lib/avatar'
import { stockPhoto, type StockPhoto } from '@/lib/menuPhoto'
import { cn } from '@/lib/utils'
import type { Menu } from '@/types/domain'

// `at`: qué parte queda a la vista cuando el lugar es más ancho o más alto que la foto. El origen de cada una: docs/fotos-menus.md.
const STOCK: Record<StockPhoto, { src: string; at: string; credit?: { author: string; license: string; url: string } }> = {
  milanesa: {
    src: milanesa,
    at: 'object-[50%_62%]',
    credit: { author: 'Gobierno de la Ciudad Autónoma de Buenos Aires', license: 'CC BY 2.5 AR', url: 'https://creativecommons.org/licenses/by/2.5/ar/deed.es' },
  },
  salchichas: { src: salchichas, at: 'object-[50%_45%]' },
  costillar: { src: costillar, at: 'object-[50%_60%]' },
  pizza: { src: pizza, at: 'object-[50%_45%]' },
  asado: { src: asado, at: 'object-[60%_55%]' },
  empanadas: { src: empanadas, at: 'object-[50%_45%]' },
  picada: { src: picada, at: 'object-[50%_60%]' },
  pastas: { src: pastas, at: 'object-[50%_50%]' },
}

type Pictured = Pick<Menu, 'title' | 'photo'>

/** La foto de un menú: la propia o, si no tiene, la de la app para su título. Null si no hay ninguna. */
export function photoOf(menu: Pictured) {
  const own = shownPhoto(menu.photo)
  if (own) return { src: own, at: 'object-center', credit: undefined }
  const key = stockPhoto(menu.title)
  return key ? STOCK[key] : null
}

/** Es adorno: el nombre del menú siempre está al lado, así que no se lee. */
export function MenuPhoto({ menu, className }: { menu: Pictured; className?: string }) {
  const photo = photoOf(menu)
  // Una foto que no se puede abrir no deja el dibujo roto.
  const [broken, setBroken] = useState<string | null>(null)
  if (!photo || photo.src === broken) return null
  return <img data-testid="menu-photo" src={photo.src} alt="" onError={() => setBroken(photo.src)} className={cn('object-cover', photo.at, className)} />
}
