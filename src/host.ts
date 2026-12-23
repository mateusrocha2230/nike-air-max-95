import gsap from 'gsap'
import { recolor, SHOE_H, SHOE_W } from './recolor'
import type { Palette } from './data'

/** Folga em volta do tênis para ele poder girar sem ser cortado. */
export const PAD = .14
/** Inclinação do tênis na referência. */
export const TILT = .31
const TURN = Math.PI * 2

/**
 * Um lugar da página onde o tênis aparece. Começa desenhando a foto em 2D e,
 * quando o three.js termina de carregar, passa a receber os quadros do palco 3D.
 */
export class Host {
  ctx: CanvasRenderingContext2D
  pose = { yaw: 0, pitch: 0, lookX: 0, lookY: 0, tilt: TILT, zoom: 1, mix: 1, dim: 0 }
  weights: number[] = Array(10).fill(1)
  /** foto pintada, usada enquanto (ou se) não há 3D */
  to: HTMLCanvasElement
  fromPalette: Palette
  version = 0
  visible = false
  live = false
  last = ''
  /** Canvas pequeno que recebe a silhueta; o desfoque vem do CSS. */
  shade: HTMLCanvasElement | null = null
  /** Diz qual zona está sob um ponto do canvas (0 a 1). O palco 3D preenche. */
  pick: ((u: number, v: number) => number | null) | null = null

  constructor(public el: HTMLCanvasElement, public palette: Palette) {
    this.ctx = el.getContext('2d')!
    this.to = recolor(palette)
    this.fromPalette = palette
    new ResizeObserver(() => this.resize()).observe(el)
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting }, { rootMargin: '80px' }).observe(el)
    this.resize()
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const w = Math.round(this.el.clientWidth * dpr), h = Math.round(this.el.clientHeight * dpr)
    if (!w || !h) return
    this.el.width = w; this.el.height = h
    this.last = ''
    if (!this.live) this.flat()
  }

  /** Versão sem WebGL. */
  flat() {
    const { width: w, height: h } = this.el
    const k = 1 + PAD * 2
    this.ctx.clearRect(0, 0, w, h)
    this.ctx.imageSmoothingQuality = 'high'
    this.ctx.drawImage(this.to, w * PAD / k, (h - w / k * SHOE_H / SHOE_W) / 2, w / k, w / k * SHOE_H / SHOE_W)
    this.castShadow()
  }

  castShadow() {
    if (!this.shade) return
    const { width: w, height: h } = this.shade, x = this.shade.getContext('2d')!
    x.clearRect(0, 0, w, h)
    x.drawImage(this.el, 0, 0, w, h)
  }

  setPalette(p: Palette, duration = 0, ease = 'power1.inOut') {
    this.fromPalette = this.palette
    this.palette = p
    this.version++
    gsap.killTweensOf(this.pose, 'mix')
    this.pose.mix = duration ? 0 : 1
    if (duration) gsap.to(this.pose, { mix: 1, duration, ease })
    if (!this.live) { this.to = recolor(p); this.flat() }
  }

  /** Volta completa mais próxima, para o tênis parar sempre de perfil. */
  get home() { return Math.round(this.pose.yaw / TURN) * TURN }

  spin(duration = 2.4) {
    gsap.killTweensOf(this.pose, 'yaw,pitch')
    gsap.to(this.pose, { yaw: this.home + TURN, pitch: 0, duration, ease: 'power2.inOut' })
  }

  /**
   * Arrastar gira 360° sem limite, com inércia; as setas do teclado também.
   * Com `rest`, o tênis volta de perfil depois de um tempo parado.
   */
  interactive({ rest = 0, onTap }: { rest?: number; onTap?: (u: number, v: number) => void } = {}) {
    const { el, pose } = this
    const tiltBy = gsap.utils.clamp(-.9, .9)
    let start: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null
    let speed = 0, lastX = 0, lastT = 0
    const settle = gsap.delayedCall(rest || 1, () => gsap.to(pose, { yaw: this.home, pitch: 0, duration: 1.4, ease: 'power3.inOut' })).pause()
    const later = () => { if (rest) settle.restart(true) }
    el.addEventListener('pointerdown', e => {
      if (e.button) return
      gsap.killTweensOf(pose, 'yaw,pitch')
      settle.pause()
      start = { x: e.clientX, y: e.clientY, yaw: pose.yaw, pitch: pose.pitch, moved: false }
      speed = 0; lastX = e.clientX; lastT = e.timeStamp
      el.setPointerCapture(e.pointerId)
      el.classList.add('grabbing')
    })
    el.addEventListener('pointermove', e => {
      if (!start) return
      const dx = e.clientX - start.x, dy = e.clientY - start.y
      if (Math.hypot(dx, dy) > 5) start.moved = true
      const k = Math.PI * 1.5 / el.clientWidth // atravessar o tênis = 3/4 de volta
      pose.yaw = start.yaw + dx * k
      if (e.pointerType === 'mouse') pose.pitch = tiltBy(start.pitch + dy * k * .8)
      const dt = Math.max(1, e.timeStamp - lastT)
      speed = speed * .6 + (e.clientX - lastX) * k / dt * .4
      lastX = e.clientX; lastT = e.timeStamp
    })
    const end = (e: PointerEvent) => {
      if (!start) return
      const tap = !start.moved && e.type === 'pointerup'
      start = null
      el.classList.remove('grabbing')
      if (tap) {
        const r = el.getBoundingClientRect()
        onTap?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
      }
      else if (e.timeStamp - lastT < 80 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.to(pose, { yaw: pose.yaw + gsap.utils.clamp(-3, 3, speed * 420), duration: 1.3, ease: 'power3.out' })
      }
      later()
    }
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
    let goal = 0
    el.addEventListener('keydown', e => {
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!dir) return
      e.preventDefault()
      goal = (gsap.isTweening(pose) ? goal : pose.yaw) + dir * Math.PI / 8
      gsap.to(pose, { yaw: goal, duration: .4, ease: 'power2.out', overwrite: 'auto' })
      later()
    })
  }
}
