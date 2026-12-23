// Las imágenes de las pruebas de la spec 009 se dibujan acá, con código: ninguna foto entra al repositorio, que es público.
import type { Page } from '@playwright/test'

/** Una carita dibujada: fondo liso, hombros y cabeza. Sirve para ver cómo queda el recorte. */
export async function carita(page: Page, fondo: string, piel: string, ancho = 600, alto = 800): Promise<Buffer> {
  const data = await page.evaluate(
    ([fondo, piel, ancho, alto]) => {
      const canvas = document.createElement('canvas')
      canvas.width = ancho as number
      canvas.height = alto as number
      const c = canvas.getContext('2d')!
      const cx = canvas.width / 2
      const cy = canvas.height / 2
      const r = Math.min(canvas.width, canvas.height) / 2
      const circulo = (x: number, y: number, radio: number, color: string) => {
        c.fillStyle = color
        c.beginPath()
        c.arc(x, y, radio, 0, Math.PI * 2)
        c.fill()
      }
      c.fillStyle = fondo as string
      c.fillRect(0, 0, canvas.width, canvas.height)
      circulo(cx, cy + r * 1.15, r * 0.85, '#2f4b6e')
      circulo(cx, cy - r * 0.12, r * 0.52, piel as string)
      circulo(cx - r * 0.18, cy - r * 0.18, r * 0.06, '#20160f')
      circulo(cx + r * 0.18, cy - r * 0.18, r * 0.06, '#20160f')
      c.strokeStyle = '#20160f'
      c.lineWidth = r * 0.05
      c.beginPath()
      c.arc(cx, cy - r * 0.05, r * 0.24, 0.2 * Math.PI, 0.8 * Math.PI)
      c.stroke()
      return canvas.toDataURL('image/png').split(',')[1]
    },
    [fondo, piel, ancho, alto] as const,
  )
  return Buffer.from(data, 'base64')
}

/** Puntos de colores al azar: lo que peor se comprime. */
export async function ruido(page: Page, lado: number): Promise<Buffer> {
  const data = await page.evaluate((lado) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = lado
    const c = canvas.getContext('2d')!
    const image = c.createImageData(lado, lado)
    let seed = 7
    for (let i = 0; i < image.data.length; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
      image.data[i] = i % 4 === 3 ? 255 : seed >>> 24
    }
    c.putImageData(image, 0, 0)
    return canvas.toDataURL('image/png').split(',')[1]
  }, lado)
  return Buffer.from(data, 'base64')
}

/**
 * Una foto de 4000 × 3000 como la saca un celular acostado: girada (Orientation 6, se ve de 3000 × 4000) y con
 * ubicación. Ya derecha: verde arriba y abajo (lo que el recorte deja afuera), rojo en la mitad de arriba del cuadrado
 * y azul en la de abajo.
 */
export async function fotoGiradaConUbicacion(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4000
    canvas.height = 3000
    const c = canvas.getContext('2d')!
    for (const [desde, hasta, color] of [[0, 500, '#00ff00'], [500, 2000, '#ff0000'], [2000, 3500, '#0000ff'], [3500, 4000, '#00ff00']] as const) {
      c.fillStyle = color
      c.fillRect(desde, 0, hasta - desde, 3000)
    }
    return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]
  })
  const jpeg = Buffer.from(data, 'base64')
  return Buffer.concat([jpeg.subarray(0, 2), exif(), jpeg.subarray(2)])
}

/** El bloque EXIF: la orientación y un puntero a la ubicación (34° S, inventada). */
function exif(): Buffer {
  const tiff = Buffer.alloc(92)
  tiff.write('II', 0)
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  const entrada = (en: number, tag: number, tipo: number, cuantos: number, valor: number) => {
    tiff.writeUInt16LE(tag, en)
    tiff.writeUInt16LE(tipo, en + 2)
    tiff.writeUInt32LE(cuantos, en + 4)
    tiff.writeUInt32LE(valor, en + 8)
  }
  tiff.writeUInt16LE(2, 8)
  entrada(10, 0x0112, 3, 1, 6) // Orientation
  entrada(22, 0x8825, 4, 1, 38) // GPSInfo
  tiff.writeUInt16LE(2, 38)
  entrada(40, 0x0001, 2, 2, 'S'.charCodeAt(0)) // GPSLatitudeRef
  entrada(52, 0x0002, 5, 3, 68) // GPSLatitude
  for (const [i, n] of [34, 0, 0].entries()) {
    tiff.writeUInt32LE(n, 68 + i * 8)
    tiff.writeUInt32LE(1, 72 + i * 8)
  }
  const cuerpo = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff])
  const cabeza = Buffer.from([0xff, 0xe1, 0, 0])
  cabeza.writeUInt16BE(cuerpo.length + 2, 2)
  return Buffer.concat([cabeza, cuerpo])
}
