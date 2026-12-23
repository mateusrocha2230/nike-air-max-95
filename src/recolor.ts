import type { Palette } from './data'

/** Luminância média de cada zona na foto original (medida ao gerar zones.png). */
const REF = [60, 65, 209, 206, 44, 56, 56, 63, 170, 108]
export const SHOE_W = 1600
export const SHOE_H = 1130

const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = () => fail(new Error(`Não foi possível carregar ${src}`))
  i.src = src
})

let shoe: HTMLImageElement
let zones: HTMLImageElement
export async function loadShoe() {
  [shoe, zones] = await Promise.all([load(import.meta.env.BASE_URL + 'img/shoe.webp'), load(import.meta.env.BASE_URL + 'img/zones.png')])
}
export const zoneImage = () => zones

const sources = new Map<number, { rgba: ImageData; zone: Uint8Array }>()
function source(w: number) {
  const hit = sources.get(w)
  if (hit) return hit
  const h = Math.round(w * SHOE_H / SHOE_W)
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(shoe, 0, 0, w, h)
  const rgba = x.getImageData(0, 0, w, h)
  x.clearRect(0, 0, w, h)
  x.imageSmoothingEnabled = false
  x.drawImage(zones, 0, 0, w, h)
  const z = x.getImageData(0, 0, w, h).data
  const zone = new Uint8Array(w * h)
  for (let i = 0; i < zone.length; i++) zone[i] = Math.min(9, z[i * 4])
  const s = { rgba, zone }
  sources.set(w, s)
  return s
}

/** Repinta a foto zona a zona, preservando costuras, textura e brilho. */
export function recolor(palette: Palette, w = SHOE_W): HTMLCanvasElement {
  const { rgba, zone } = source(w)
  const out = new ImageData(new Uint8ClampedArray(rgba.data), rgba.width, rgba.height)
  const d = out.data
  // tabela por zona: luminância original -> cor final
  const lut = palette.map((hex, k) => {
    if (!hex) return null
    const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
    const lum = rgb[0] * .299 + rgb[1] * .587 + rgb[2] * .114
    // base escura pintada de cor clara: comprime o contraste para não estourar
    const gamma = REF[k] < 100 && lum > 70 ? .5 : 1
    const t = new Uint8ClampedArray(768)
    for (let L = 0; L < 256; L++) {
      const s = (L / REF[k]) ** gamma
      for (let c = 0; c < 3; c++) t[L * 3 + c] = s <= 1 ? rgb[c] * s : rgb[c] + (255 - rgb[c]) * Math.min(1, (s - 1) * .3)
    }
    return t
  })
  for (let i = 0, p = 0; i < zone.length; i++, p += 4) {
    if (!d[p + 3]) continue
    const t = lut[zone[i]]
    if (!t) continue
    const r = d[p], g = d[p + 1], b = d[p + 2]
    const L = (r * 77 + g * 150 + b * 29) >> 8
    let m = 1
    if (zone[i] === 9) { // cápsulas de ar: só o gás colorido muda, o plástico transparente fica
      const hi = Math.max(r, g, b)
      m = hi ? Math.min(1, (hi - Math.min(r, g, b)) / hi * 2) : 0
    }
    d[p] = L + (t[L * 3] - L) * m
    d[p + 1] = L + (t[L * 3 + 1] - L) * m
    d[p + 2] = L + (t[L * 3 + 2] - L) * m
  }
  const c = document.createElement('canvas')
  c.width = out.width; c.height = out.height
  c.getContext('2d')!.putImageData(out, 0, 0)
  return c
}

/* ---- miniaturas: cartões, loja, sacola, favoritos e busca ---- */
export const THUMB_W = 900
export const THUMB_H = 636
type Snapshot = (p: Palette) => HTMLCanvasElement
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='
const thumbs = new Map<string, string>()
let snapshot: Snapshot | null = null
let waiting = true

function photo(p: Palette) {
  const c = document.createElement('canvas')
  c.width = THUMB_W; c.height = THUMB_H
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'
  x.drawImage(recolor(p, 1000), 0, 0, THUMB_W, THUMB_H)
  return c
}
function url(key: string) {
  if (waiting) return BLANK
  let u = thumbs.get(key)
  if (!u) {
    const p = key.split(',').map(c => c || null)
    u = (snapshot ?? photo)(p).toDataURL('image/webp', .9)
    thumbs.set(key, u)
  }
  return u
}
const refresh = () => document.querySelectorAll<HTMLImageElement>('img[data-thumb]').forEach(i => { i.src = url(i.dataset.thumb!) })

/** Atributos de <img> para um tênis nas cores dadas; a imagem se atualiza quando o 3D fica pronto. */
export const thumb = (p: Palette) => `src="${url(p.join())}" data-thumb="${p.join()}"`
export function setThumb(img: HTMLImageElement, p: Palette) {
  img.dataset.thumb = p.join()
  img.src = url(p.join())
}
/** Liga a fonte das miniaturas: o modelo 3D ou, sem ele (null), a foto. */
export function useSnapshots(s: Snapshot | null) {
  if (s !== snapshot) thumbs.clear()
  snapshot = s
  waiting = false
  refresh()
}
