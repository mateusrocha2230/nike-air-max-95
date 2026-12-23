import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { BASE, ORIGINAL, PRODUCTS, SWATCHES, ZONES, money, productById, type Category, type Palette, type Product } from './data'
import { $, close, icon, initDialogs, open, quickAdd } from './dialogs'
import { Host } from './host'
import { calm, initMotion, scrollTo } from './motion'
import { loadShoe, SHOE_H, SHOE_W, thumb, useSnapshots, zoneImage } from './recolor'
import { favorites, onChange, toggleFavorite } from './store'

await loadShoe()

let category: Category = 'men'
let current = 0
/** Na seção do corpo toda parte em destaque aparece escura, inclusive as claras. */
const INK: Palette = ORIGINAL.map((_, i) => i === 2 ? '#2c2c33' : i === 3 ? '#34343c' : null)
const hero = new Host($<HTMLCanvasElement>('#hero-view'), PRODUCTS[0].palette)
const story = new Host($<HTMLCanvasElement>('#story-view'), INK)
const custom = new Host($<HTMLCanvasElement>('#custom-view'), ORIGINAL)

hero.shade = $<HTMLCanvasElement>('.shade')
hero.shade.width = 314; hero.shade.height = 242
hero.castShadow()

/* ---------- hero: carrossel ---------- */
const track = $('#track')
const stars = `<span class="stars" role="img" aria-label="5 de 5 estrelas">${'<svg><use href="#i-star"/></svg>'.repeat(5)}</span>`
const card = (p: Product) => `<li class="card"><button class="pick" data-id="${p.id}" aria-label="Ver ${p.color}"><img ${thumb(p.palette)} alt="" width="900" height="636"><span class="txt">Nike Air Max 95${stars}<span>${money(p.price)}</span><small>4 cores</small></span></button><button class="add" data-add="${p.id}" aria-label="Adicionar ${p.color} à sacola">${icon('plus')}</button></li>`
const after = (i: number, n: number) => Array.from({ length: n }, (_, k) => PRODUCTS[(i + 1 + k) % PRODUCTS.length])
const drawTrack = (n = 4) => { track.innerHTML = after(current, n).map(card).join('') }
drawTrack()

let moving: gsap.core.Timeline | null = null
function show(id: string) {
  const to = PRODUCTS.findIndex(p => p.id === id)
  if (to < 0 || to === current) return
  moving?.progress(1)
  const hop = (to - current + PRODUCTS.length) % PRODUCTS.length
  const hadFocus = track.contains(document.activeElement)
  drawTrack(4 + hop)
  const cards = track.children as HTMLCollectionOf<HTMLElement>
  const shift = cards[hop].offsetLeft - cards[0].offsetLeft
  current = to
  $('#pager').textContent = `0${to + 1} / 0${PRODUCTS.length}`
  $('#hero-price').textContent = `RON ${Math.floor(PRODUCTS[to].price)}`
  hero.el.setAttribute('aria-label', `Nike Air Max 95, ${PRODUCTS[to].color}. Arraste ou use as setas do teclado para girar.`)
  const done = () => {
    drawTrack()
    gsap.set(track, { x: 0 })
    track.parentElement!.scrollLeft = 0
    if (hadFocus) $('#next').focus({ preventScroll: true })
    moving = null
  }
  const bar = { width: `${(to + 1) * 100 / PRODUCTS.length}%` }
  if (calm()) { hero.setPalette(PRODUCTS[to].palette); gsap.set('.pager b', bar); done(); return }
  hero.setPalette(PRODUCTS[to].palette, .7, 'power1.in')
  gsap.killTweensOf(hero.pose, 'yaw,pitch')
  moving = gsap.timeline({ onComplete: done })
    .to(hero.pose, { yaw: hero.home + Math.PI * 2, pitch: 0, duration: 1.25, ease: 'power2.inOut' }, 0)
    .to(track, { x: -shift, duration: .85, ease: 'power3.inOut' }, 0)
    .to('.pager b', { ...bar, duration: .85, ease: 'power3.inOut' }, 0)
    .fromTo('.offer > *', { opacity: 0, x: 18 }, { opacity: 1, x: 0, duration: .6, stagger: .07, ease: 'power3.out' }, .35)
}
$('#next').addEventListener('click', () => show(after(current, 1)[0].id))
hero.interactive({ rest: 3 })
$('#turn').addEventListener('click', () => hero.spin(calm() ? .01 : 2.6))

/* cartões do hero e da loja */
for (const list of [track, $('#grid')]) list.addEventListener('click', e => {
  const t = e.target as Element
  const add = t.closest<HTMLElement>('[data-add]'), pick = t.closest<HTMLElement>('[data-id]'), fav = t.closest<HTMLElement>('[data-fav]')
  if (add) quickAdd(productById(add.dataset.add!)!, category)
  else if (fav) toggleFavorite(fav.dataset.fav!)
  else if (pick && list === track) show(pick.dataset.id!)
  else if (pick) quickAdd(productById(pick.dataset.id!)!, category)
})

/* ---------- loja ---------- */
function drawShop() {
  const items = PRODUCTS.filter(p => p.categories.includes(category))
  // 5 itens: 2 largos + 3; 4 itens: 2 + 2; 3 itens: uma linha
  const wide = items.length === 5 ? 2 : items.length === 4 ? 4 : 0
  $('#grid').innerHTML = items.map((p, i) => `<li class="item${i < wide ? ' wide' : ''}"><button class="heart" data-fav="${p.id}" aria-label="Favoritar ${p.color}" aria-pressed="${favorites.includes(p.id)}">${icon('heart')}</button>
    <button class="pick" data-id="${p.id}" aria-label="Escolher tamanho de ${p.color}"><img ${thumb(p.palette)} alt="Nike Air Max 95, ${p.color}" width="900" height="636"></button>
    <div class="info"><h3>${p.name}</h3><p>${p.color}</p><strong>${money(p.price)}</strong></div>
    <button class="add" data-add="${p.id}" aria-label="Adicionar ${p.color} à sacola">${icon('plus')}</button></li>`).join('')
}
function setCategory(c: Category, animate = true) {
  if (c === category) return
  category = c
  document.querySelectorAll<HTMLElement>('.shop [data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === c)))
  drawShop()
  mark(c)
  ScrollTrigger.refresh()
  if (animate && !calm()) gsap.from('#grid .item', { y: 36, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out', clearProps: 'transform,opacity' })
}
document.querySelectorAll<HTMLElement>('.shop [data-cat]').forEach(b => b.addEventListener('click', () => setCategory(b.dataset.cat as Category)))
drawShop()
onChange(() => document.querySelectorAll<HTMLElement>('[data-fav]').forEach(b => b.setAttribute('aria-pressed', String(favorites.includes(b.dataset.fav!)))))

/* ---------- navegação ---------- */
function mark(n: string) {
  const b = $<HTMLElement>(`.nav [data-nav=${n}]`)
  document.querySelectorAll('.nav button').forEach(x => x.removeAttribute('aria-current'))
  b.setAttribute('aria-current', 'true')
  // a barra verde fica 9u à esquerda do centro do item, como na referência
  const m = $('.nav-mark')
  gsap.to(m, { x: b.offsetLeft - $<HTMLElement>('.nav [data-nav=men]').offsetLeft + (b.offsetWidth - $<HTMLElement>('.nav [data-nav=men]').offsetWidth) / 2, duration: calm() ? 0 : .5, ease: 'power3.inOut' })
}
document.querySelectorAll<HTMLElement>('[data-nav]').forEach(b => b.addEventListener('click', () => {
  const n = b.dataset.nav!
  if ($<HTMLDialogElement>('#menu').open) close('menu')
  if (n === 'favorites') return open('favorites')
  mark(n)
  if (n === 'customize') return scrollTo('#customize')
  setCategory(n as Category, false)
  scrollTo('#shop')
}))
initDialogs(id => { scrollTo('#top'); show(id) })

/* ---------- customização ---------- */
let mine: Palette = [...ORIGINAL]
let zone = 2
$('#zones').innerHTML = ZONES.map((z, i) => `<button data-z="${i}"><i></i>${z}</button>`).join('')
$('#swatches').innerHTML = SWATCHES.map(([n, c]) => `<button data-c="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join('') + '<label title="Qualquer cor"><input type="color" id="any" aria-label="Qualquer cor"></label>'
function drawPanel() {
  document.querySelectorAll<HTMLElement>('#zones button').forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === zone))
    b.querySelector('i')!.style.background = mine[i] ?? BASE[i]
  })
  document.querySelectorAll<HTMLElement>('#swatches button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === mine[zone])))
  $<HTMLInputElement>('#any').value = mine[zone] ?? BASE[zone]
}
const paint = (p: Palette, d = .35) => { mine = p; custom.setPalette(mine, calm() ? 0 : d); drawPanel() }
function selectZone(i: number) {
  zone = i
  drawPanel()
  // pisca a parte escolhida para mostrar onde ela fica
  gsap.killTweensOf(custom.pose, 'dim')
  custom.weights.forEach((_, k) => { custom.weights[k] = k === i ? 1 : 0 })
  gsap.fromTo(custom.pose, { dim: calm() ? .5 : .75 }, { dim: 0, duration: calm() ? .01 : .8, delay: .15, ease: 'power2.inOut' })
}
$('#zones').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-z]'); if (b) selectZone(+b.dataset.z!) })
$('#swatches').addEventListener('click', e => { const c = (e.target as HTMLElement).dataset.c; if (c) paint(mine.map((v, i) => i === zone ? c : v)) })
$<HTMLInputElement>('#any').addEventListener('change', e => paint(mine.map((v, i) => i === zone ? (e.target as HTMLInputElement).value : v)))
$('#custom-reset').addEventListener('click', () => paint([...ORIGINAL]))
$('#custom-shuffle').addEventListener('click', () => {
  const pool = gsap.utils.shuffle(SWATCHES.map(s => s[1])).slice(0, 4) // 4 cores repetidas combinam melhor que 10 soltas
  const next = ZONES.map(() => gsap.utils.random(pool))
  next[8] = gsap.utils.random(pool.filter(c => c !== next[4])) // o swoosh nunca some na faixa de trás
  paint(next, .6)
})
$('#custom-add').addEventListener('click', () => quickAdd({ palette: mine }, category))
{
  const c = document.createElement('canvas')
  c.width = SHOE_W; c.height = SHOE_H
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(zoneImage(), 0, 0)
  // sem 3D, a zona sai do mapa da foto
  const pickPhoto = (u: number, v: number) => {
    // canvas -> foto (a folga em volta é de 14% da largura em cada lado)
    const px = (u * 1.28 - .14) * SHOE_W
    const h = custom.el.clientHeight / custom.el.clientWidth * 1.28 * SHOE_W
    const py = v * h - (h - SHOE_H) / 2
    if (px < 0 || py < 0 || px >= SHOE_W || py >= SHOE_H) return null
    if (!custom.to.getContext('2d')!.getImageData(px, py, 1, 1).data[3]) return null
    return Math.min(9, x.getImageData(px, py, 1, 1).data[0])
  }
  custom.interactive({ onTap: (u, v) => { const z = (custom.pick ?? pickPhoto)(u, v); if (z !== null) selectZone(z) } })
}
drawPanel()

// sem WebGL, a foto continua no lugar
const ready = import('./stage3d').then(m => m.startStage([hero, story, custom])).then(s => useSnapshots(s.snapshot)).catch(err => { console.warn('3D indisponível, mostrando a foto.', err); useSnapshots(null) })
let slow = true
ready.then(() => { slow = false })
setTimeout(() => { if (slow) useSnapshots(null) }, 2500) // rede lenta: foto primeiro, 3D quando chegar
initMotion(hero, story, custom, ready)
if (import.meta.env.DEV) Object.assign(window, { am95: { hero, story, custom } })
