import { centerSquare, PHOTO_MAX, PHOTO_SIZE } from '@/lib/avatar'

/** De mejor a peor: se usa la primera calidad con la que la foto entra en el tamaño. */
const QUALITIES = [0.85, 0.75, 0.65, 0.5, 0.35, 0.2, 0.1]

/**
 * La foto elegida, achicada en este equipo (spec 009, punto 5): el cuadrado del medio, en JPEG, sin nada de lo que el
 * archivo traía adentro. El navegador la abre ya derecha. Falla si el archivo no es una imagen.
 */
export async function shrinkPhoto(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const { x, y, side } = centerSquare(image.naturalWidth, image.naturalHeight)
    if (side === 0) throw new Error('La imagen no tiene tamaño')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PHOTO_SIZE
    const context = canvas.getContext('2d')!
    // JPEG no tiene transparencia: sin fondo, lo transparente saldría negro.
    context.fillStyle = 'white'
    context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, x, y, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
    for (const quality of QUALITIES) {
      const photo = canvas.toDataURL('image/jpeg', quality)
      if (photo.length < PHOTO_MAX) return photo
    }
    throw new Error('La foto no entra en el tamaño')
  } finally {
    URL.revokeObjectURL(url)
  }
}
