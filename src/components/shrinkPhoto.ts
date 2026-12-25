import { centerSquare, PHOTO_MAX, PHOTO_SIZE } from '@/lib/avatar'
import { fitInside, MENU_PHOTO_MAX, MENU_PHOTO_SIDE } from '@/lib/menuPhoto'

/** De mejor a peor: se usa la primera calidad con la que la foto entra en el tamaño. */
const QUALITIES = [0.85, 0.75, 0.65, 0.5, 0.35, 0.2, 0.1]

/** Qué parte de la imagen se guarda y en qué medidas. */
interface Crop {
  x: number
  y: number
  width: number
  height: number
  to: { width: number; height: number }
}

/**
 * La foto elegida, achicada en este equipo, en JPEG y sin nada de lo que el archivo traía adentro. El navegador la abre
 * ya derecha. Falla si el archivo no es una imagen.
 */
async function shrink(file: Blob, cropOf: (width: number, height: number) => Crop, max: number): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const { x, y, width, height, to } = cropOf(image.naturalWidth, image.naturalHeight)
    if (width === 0 || height === 0) throw new Error('La imagen no tiene tamaño')
    const canvas = document.createElement('canvas')
    canvas.width = to.width
    canvas.height = to.height
    const context = canvas.getContext('2d')!
    // JPEG no tiene transparencia: sin fondo, lo transparente saldría negro.
    context.fillStyle = 'white'
    context.fillRect(0, 0, to.width, to.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, x, y, width, height, 0, 0, to.width, to.height)
    for (const quality of QUALITIES) {
      const photo = canvas.toDataURL('image/jpeg', quality)
      if (photo.length < max) return photo
    }
    throw new Error('La foto no entra en el tamaño')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** La de una persona (spec 009, punto 5): el cuadrado del medio. */
export const shrinkPhoto = (file: Blob): Promise<string> =>
  shrink(
    file,
    (w, h) => {
      const { x, y, side } = centerSquare(w, h)
      return { x, y, width: side, height: side, to: { width: PHOTO_SIZE, height: PHOTO_SIZE } }
    },
    PHOTO_MAX,
  )

/** La de un menú: entera. */
export const shrinkMenuPhoto = (file: Blob): Promise<string> => shrink(file, (width, height) => ({ x: 0, y: 0, width, height, to: fitInside(width, height, MENU_PHOTO_SIDE) }), MENU_PHOTO_MAX)
