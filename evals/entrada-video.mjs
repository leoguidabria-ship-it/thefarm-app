// C51–C53 (spec 005): el video de la entrada tiene el formato pactado, no pasa el límite de destellos y no tiene rojo.
// Se corre solo: `node evals/entrada-video.mjs [c51|c52|c53 ...] [--video ruta.mp4]`. Sin nombres, corre los tres.
// Necesita `ffmpeg` y `ffprobe` en el PATH. Sale con 1 si algún chequeo falla y con 2 si no puede medir.
import { execFileSync, spawnSync } from 'node:child_process'
import { statSync } from 'node:fs'

const args = process.argv.slice(2)
const i = args.indexOf('--video')
const video = i >= 0 ? args.splice(i, 2)[1] : new URL('../src/assets/entrada.mp4', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const pedidos = args.length ? args.map((a) => a.toLowerCase()) : ['c51', 'c52', 'c53']

function ffprobe() {
  try {
    return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', video], { encoding: 'utf8' }))
  } catch (e) {
    console.error(`no se pudo correr ffprobe sobre ${video}: ${e.message.split('\n')[0]}`)
    process.exit(2)
  }
}

/** Los cuadros del video, reducidos a `ancho × alto` y en RGB: un arreglo de Buffers. */
function cuadros(ancho, alto) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `scale=${ancho}:${alto}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 })
  if (r.error || r.status !== 0) {
    console.error(`no se pudo correr ffmpeg sobre ${video}: ${r.error?.message ?? String(r.stderr).split('\n')[0]}`)
    process.exit(2)
  }
  const tam = ancho * alto * 3
  const out = []
  for (let o = 0; o + tam <= r.stdout.length; o += tam) out.push(r.stdout.subarray(o, o + tam))
  return out
}

const lineal = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const TABLA = Float64Array.from({ length: 256 }, (_, c) => lineal(c))
const luminancia = (f, p) => 0.2126 * TABLA[f[p]] + 0.7152 * TABLA[f[p + 1]] + 0.0722 * TABLA[f[p + 2]]

const chequeos = {
  c51() {
    const p = ffprobe()
    const v = p.streams.filter((s) => s.codec_type === 'video')
    const sonido = p.streams.filter((s) => s.codec_type === 'audio')
    const bytes = statSync(video).size
    const dur = Number(p.format.duration)
    const problemas = []
    if (bytes > 2_000_000) problemas.push(`pesa ${bytes} bytes y el máximo es 2.000.000`)
    if (v.length !== 1 || v[0].codec_name !== 'h264') problemas.push(`el video no es un solo H.264 (${v.map((s) => s.codec_name).join(',') || 'sin video'})`)
    if (sonido.length) problemas.push(`tiene ${sonido.length} pista(s) de sonido`)
    if (v[0] && (v[0].width !== 750 || v[0].height !== 1624)) problemas.push(`mide ${v[0].width}×${v[0].height} y tiene que medir 750×1624`)
    if (!(dur >= 5 && dur <= 8)) problemas.push(`dura ${dur} s y tiene que durar entre 5 y 8`)
    return { problemas, resumen: `${bytes} bytes, ${v[0]?.codec_name}, ${v[0]?.width}×${v[0]?.height}, ${dur.toFixed(3)} s, sin sonido` }
  },

  // WCAG 2.3.1: un destello es un par de cambios opuestos de luminancia relativa de 0,1 o más (con el lado oscuro por debajo
  // de 0,8) en el 7 % de la pantalla o más. Se mide en una grilla de 47 × 102 celdas y de dos maneras; vale la peor:
  //   · por cuadro: un cuadro «cambia hacia arriba» o «hacia abajo» cuando el 7 % de las celdas cambia 0,1 o más contra el anterior;
  //   · por vaivén: cada celda marca un cambio cuando su luminancia se da vuelta 0,1 o más contra su último extremo (así cuenta
  //     también un cambio lento, repartido en varios cuadros), y el cuadro cambia cuando el 7 % de las celdas lo marca.
  // En los dos casos se compactan los cambios seguidos del mismo sentido, y en cada ventana de 1 s los destellos son la
  // mitad de los tramos alternados.
  c52() {
    const [W, H, MIN, AREA] = [47, 102, 0.1, 0.07]
    const fr = cuadros(W, H)
    const fps = fr.length / Number(ffprobe().format.duration)
    const celdas = W * H
    const porCuadro = []
    const arriba = new Int32Array(fr.length)
    const abajo = new Int32Array(fr.length)
    for (let k = 1; k < fr.length; k++) {
      let sube = 0
      let baja = 0
      for (let c = 0; c < celdas; c++) {
        const a = luminancia(fr[k - 1], c * 3)
        const b = luminancia(fr[k], c * 3)
        if (Math.abs(b - a) >= MIN && Math.min(a, b) < 0.8) b > a ? sube++ : baja++
      }
      if (sube / celdas >= AREA) porCuadro.push({ t: k / fps, signo: 1 })
      else if (baja / celdas >= AREA) porCuadro.push({ t: k / fps, signo: -1 })
    }
    for (let c = 0; c < celdas; c++) {
      let lo = luminancia(fr[0], c * 3)
      let hi = lo
      let dir = 0
      for (let k = 1; k < fr.length; k++) {
        const v = luminancia(fr[k], c * 3)
        if (dir >= 0) hi = Math.max(hi, v)
        if (dir <= 0) lo = Math.min(lo, v)
        if (dir <= 0 && v - lo >= MIN) {
          dir = 1
          if (lo < 0.8) arriba[k]++
          hi = v
        } else if (dir >= 0 && hi - v >= MIN) {
          dir = -1
          if (v < 0.8) abajo[k]++
          lo = v
        }
      }
    }
    const porVaiven = []
    for (let k = 1; k < fr.length; k++) {
      if (arriba[k] / celdas >= AREA) porVaiven.push({ t: k / fps, signo: 1 })
      else if (abajo[k] / celdas >= AREA) porVaiven.push({ t: k / fps, signo: -1 })
    }
    const peorVentana = (eventos) => {
      let peor = 0
      let desde = 0
      for (const e of eventos) {
        let tramos = 0
        let previo = 0
        for (const x of eventos) {
          if (x.t < e.t || x.t >= e.t + 1) continue
          if (x.signo !== previo) tramos++
          previo = x.signo
        }
        if (tramos / 2 > peor) [peor, desde] = [tramos / 2, e.t]
      }
      return { peor, desde }
    }
    const a = peorVentana(porCuadro)
    const b = peorVentana(porVaiven)
    const peor = Math.max(a.peor, b.peor)
    const problemas = peor > 3 ? [`hay ${peor} destellos en un segundo y el máximo es 3`] : []
    const f = (x) => `${x.peor} desde ${x.desde.toFixed(2)} s`
    return { problemas, resumen: `${peor} destellos en el peor segundo (por cuadro: ${f(a)}; por vaivén: ${f(b)})` }
  },

  c53() {
    const [W, H] = [188, 406]
    const fr = cuadros(W, H)
    let peor = 0
    let en = 0
    fr.forEach((f, k) => {
      let rojo = 0
      for (let p = 0; p < f.length; p += 3) {
        const [r, g, b] = [f[p] / 255, f[p + 1] / 255, f[p + 2] / 255]
        const max = Math.max(r, g, b)
        const min = Math.min(r, g, b)
        if (max < 0.4 || max === 0 || (max - min) / max < 0.7) continue
        let h = max === r ? ((g - b) / (max - min)) * 60 : max === g ? (2 + (b - r) / (max - min)) * 60 : (4 + (r - g) / (max - min)) * 60
        h = ((h % 360) + 360) % 360
        if (h <= 12 || h >= 348) rojo++
      }
      const parte = rojo / (W * H)
      if (parte > peor) [peor, en] = [parte, k]
    })
    const problemas = peor > 0.1 ? [`el cuadro ${en} tiene ${(peor * 100).toFixed(1)} % de rojo pleno y el máximo es 10 %`] : []
    return { problemas, resumen: `rojo pleno: ${(peor * 100).toFixed(2)} % en el peor de ${fr.length} cuadros` }
  },
}

let mal = 0
for (const nombre of pedidos) {
  if (!chequeos[nombre]) {
    console.error(`no existe el chequeo ${nombre}`)
    process.exit(2)
  }
  const { problemas, resumen } = chequeos[nombre]()
  console.log(`${problemas.length ? 'FAIL' : 'PASS'} ${nombre.toUpperCase()} ${resumen}`)
  for (const p of problemas) console.log(`     | ${p}`)
  if (problemas.length) mal++
}
process.exit(mal ? 1 : 0)
