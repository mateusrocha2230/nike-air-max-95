import gsap from 'gsap'
import { PRODUCTS, SIZES, money, type Category, type Palette, type Product } from './data'
import { setThumb, thumb } from './recolor'
import { addToBag, bag, favorites, onChange, setQty, toggleFavorite } from './store'
import { calm, lenis } from './motion'

export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!
export const icon = (n: string) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`
const CATS: Record<Category, string> = { men: 'Masculino', women: 'Feminino', kids: 'Infantil' }

export function open(id: string) {
  const d = $<HTMLDialogElement>('#' + id)
  if (d.open) return
  d.showModal()
  lenis?.stop()
  if (calm()) return
  const from = d.classList.contains('drawer') ? { x: 80 } : { y: d.classList.contains('top-sheet') ? -40 : 40 }
  gsap.fromTo(d, { ...from, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: .45, ease: 'power3.out', clearProps: 'transform,opacity' })
}
export const close = (id: string) => $<HTMLDialogElement>('#' + id).close()

export function toast(msg: string) {
  const t = $('#toast')
  t.textContent = msg
  gsap.killTweensOf(t)
  gsap.timeline().fromTo(t, { opacity: 0, y: calm() ? 0 : 16 }, { opacity: 1, y: 0, duration: .3 }).to(t, { opacity: 0, duration: .3 }, '+=2.4')
}

/* ---- escolha de tamanho ---- */
let pick: { id: string; color: string; price: number; palette: Palette; cats: Category[] }
let cat: Category = 'men'
let size = ''
function drawSizes() {
  $('#quick-cats').innerHTML = pick.cats.map(c => `<button data-c="${c}" aria-pressed="${c === cat}">${CATS[c]}</button>`).join('')
  $('#quick-sizes').innerHTML = SIZES[cat].map(s => `<button data-s="${s}" aria-pressed="${s === size}">${s}</button>`).join('')
}
export function quickAdd(p: Product | { palette: Palette }, preferred: Category) {
  pick = 'id' in p ? { ...p, cats: p.categories } : { id: 'custom', color: 'Sua criação', price: 989.99, palette: [...p.palette], cats: ['men', 'women', 'kids'] }
  cat = pick.cats.includes(preferred) ? preferred : pick.cats[0]
  size = ''
  setThumb($<HTMLImageElement>('#quick-img'), pick.palette)
  $('#quick-color').textContent = pick.color
  $('#quick-price').textContent = money(pick.price)
  $('#quick-err').textContent = ''
  drawSizes()
  open('quick')
}

export function initDialogs(showProduct: (id: string) => void) {
  document.querySelectorAll<HTMLDialogElement>('dialog').forEach(d => {
    d.addEventListener('click', e => {
      const t = e.target as Element
      if (t === d) { // clique no fundo escurecido
        const r = d.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close()
      } else if (t.closest('[data-close]')) d.close()
    })
    d.addEventListener('close', () => { if (!$('dialog[open]')) lenis?.start() })
  })
  document.querySelectorAll<HTMLElement>('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open!)))

  $('#quick-cats').addEventListener('click', e => {
    const c = (e.target as HTMLElement).dataset.c as Category | undefined
    if (!c) return
    cat = c; size = ''
    drawSizes()
    $(`#quick-cats [data-c=${c}]`).focus()
  })
  $('#quick-sizes').addEventListener('click', e => {
    const s = (e.target as HTMLElement).dataset.s
    if (!s) return
    size = s
    $('#quick-err').textContent = ''
    drawSizes()
    $(`#quick-sizes [data-s="${s}"]`).focus()
  })
  $('#quick-add').addEventListener('click', () => {
    if (!size) { $('#quick-err').textContent = 'Escolha um tamanho primeiro.'; return }
    addToBag({ id: pick.id, color: pick.color, price: pick.price, palette: pick.palette, cat, size })
    close('quick')
    toast(`Na sacola, tamanho ${size}`)
    if (!calm()) gsap.fromTo('[data-bag-count]', { scale: 1.8 }, { scale: 1, duration: .6, ease: 'back.out(3)' })
  })

  /* ---- sacola ---- */
  onChange(() => {
    const n = bag.reduce((a, l) => a + l.qty, 0)
    const badge = $('[data-bag-count]')
    badge.hidden = !n
    badge.textContent = String(n)
    $('.tools [data-open=bag]').setAttribute('aria-label', `Abrir sacola, ${n} ${n === 1 ? 'item' : 'itens'}`)
    $('#bag-lines').innerHTML = bag.length ? bag.map((l, i) => `<li class="line"><img ${thumb(l.palette)} alt="">
      <div><b>Air Max 95</b><span class="c"></span><div class="qty"><button data-i="${i}" data-d="-1" aria-label="Diminuir">${icon('minus')}</button><output>${l.qty}</output><button data-i="${i}" data-d="1" aria-label="Aumentar">${icon('plus')}</button></div></div>
      <b>${money(l.price * l.qty)}</b></li>`).join('') : '<li class="empty">Sua sacola está vazia. Toque no + de um tênis para adicionar.</li>'
    // vem do localStorage: entra como texto, nunca como HTML
    document.querySelectorAll('#bag-lines .c').forEach((el, i) => { const l = bag[i]; el.textContent = `${l.color}, ${CATS[l.cat] ?? ''} ${l.size}` })
    $('#bag-total').innerHTML = bag.length ? `<div><span>Total</span><span>${money(bag.reduce((a, l) => a + l.price * l.qty, 0))}</span></div><button class="btn" id="checkout">Finalizar compra</button><p id="checkout-note" role="status"></p>` : ''
  })
  $('#bag').addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-d]')
    if (b) {
      const i = +b.dataset.i!, d = b.dataset.d!
      setQty(i, bag[i].qty + +d)
      ;($<HTMLElement>(`#bag-lines [data-i="${i}"][data-d="${d}"]`) ?? $('#bag .x')).focus()
    } else if ((e.target as Element).id === 'checkout') $('#checkout-note').textContent = 'Este site é um conceito, então a compra para aqui. Nada foi pedido nem cobrado.'
  })

  /* ---- favoritos ---- */
  const row = (p: Product, extra = '') => `<li class="line"><img ${thumb(p.palette)} alt=""><button class="open" data-show="${p.id}"><b>Air Max 95</b><span>${p.color}<br>${money(p.price)}</span></button>${extra}</li>`
  onChange(() => {
    $('#fav-lines').innerHTML = favorites.length
      ? PRODUCTS.filter(p => favorites.includes(p.id)).map(p => row(p, `<button data-unfav="${p.id}" class="heart" style="position:static" aria-pressed="true" aria-label="Tirar ${p.color} dos favoritos">${icon('heart')}</button>`)).join('')
      : '<li class="empty">Nenhum favorito ainda. Toque no coração de um tênis para guardar aqui.</li>'
  })
  for (const id of ['favorites', 'search']) $('#' + id).addEventListener('click', e => {
    const t = e.target as Element
    const un = t.closest<HTMLElement>('[data-unfav]'), show = t.closest<HTMLElement>('[data-show]')
    if (un) { toggleFavorite(un.dataset.unfav!); $('#favorites .x').focus() }
    if (show) { close(id); showProduct(show.dataset.show!) }
  })

  /* ---- busca ---- */
  const q = $<HTMLInputElement>('#q')
  const find = () => {
    const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const words = plain(q.value).split(/\s+/).filter(Boolean)
    const hits = PRODUCTS.filter(p => {
      const tokens = plain(`${p.name} ${p.color} ${p.categories.map(c => CATS[c]).join(' ')}`).split(/[^a-z0-9]+/)
      return words.every(w => tokens.some(t => t.startsWith(w)))
    })
    $('#results').innerHTML = hits.map(p => row(p)).join('') || '<li class="empty">Nada encontrado. Tente uma cor, como laranja ou preto.</li>'
  }
  q.addEventListener('input', find)
  $('.tools [data-open=search]').addEventListener('click', () => { q.value = ''; find(); q.focus() })
}
