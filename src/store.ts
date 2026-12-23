import { productById, type Category, type Palette } from './data'

export interface Line { id: string; color: string; price: number; palette: Palette; cat: Category; size: string; qty: number }

const read = <T,>(k: string, ok: (v: unknown) => v is T, fallback: T): T => {
  try { const v: unknown = JSON.parse(localStorage.getItem(k) ?? 'null'); return ok(v) ? v : fallback } catch { return fallback }
}
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* modo privado: só vale para esta visita */ } }

const isLines = (v: unknown): v is Line[] => Array.isArray(v) && v.every(l => l && typeof l.price === 'number' && l.qty > 0 && Array.isArray(l.palette) && l.palette.length === 10 && l.palette.every((c: unknown) => c === null || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))))
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every(i => typeof i === 'string' && productById(i))

export let bag = read('am95-bag', isLines, [])
export let favorites = read('am95-fav', isIds, [])

const listeners = new Set<() => void>()
export const onChange = (f: () => void) => { listeners.add(f); f() }
const emit = () => { write('am95-bag', bag); write('am95-fav', favorites); listeners.forEach(f => f()) }

const same = (a: Line, b: Omit<Line, 'qty'>) => a.id === b.id && a.size === b.size && a.cat === b.cat && a.palette.join() === b.palette.join()
export function addToBag(l: Omit<Line, 'qty'>) {
  const hit = bag.find(b => same(b, l))
  if (hit) hit.qty++
  else bag = [...bag, { ...l, palette: [...l.palette], qty: 1 }]
  emit()
}
export function setQty(i: number, qty: number) {
  if (qty < 1) bag = bag.filter((_, k) => k !== i)
  else bag[i].qty = qty
  emit()
}
export function toggleFavorite(id: string) {
  favorites = favorites.includes(id) ? favorites.filter(f => f !== id) : [...favorites, id]
  emit()
}
