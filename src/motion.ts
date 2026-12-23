import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import type { Host } from './host'

gsap.registerPlugin(ScrollTrigger)

const reduce = matchMedia('(prefers-reduced-motion: reduce)')
export const calm = () => reduce.matches
export let lenis: Lenis | null = null

export function scrollTo(target: string) {
  const el = document.querySelector<HTMLElement>(target)!
  if (lenis) { lenis.start(); lenis.scrollTo(target === '#top' ? 0 : el, { duration: 1.3 }) }
  else if (target === '#top') window.scrollTo(0, 0)
  else el.scrollIntoView()
}

/** Partes do tênis destacadas em cada passo: pele, músculo, costelas, coluna. */
const PARTS = [[2], [3, 4, 5, 6], [7], [0, 9]]
const WORDS = ['PELE', 'MÚSCULO', 'COSTELAS', 'COLUNA']
/** Pose em que cada parte fica de frente para quem olha. */
const POSES = [
  { yaw: .55, pitch: .85, tilt: .12, zoom: 1 },
  { yaw: -.3, pitch: .05, tilt: .1, zoom: 1.05 },
  { yaw: 1.05, pitch: .75, tilt: 0, zoom: .92 },
  { yaw: .15, pitch: -.75, tilt: .1, zoom: 1.05 },
]

export function initMotion(hero: Host, story: Host, custom: Host, ready: Promise<unknown>) {
  const steps = [...document.querySelectorAll<HTMLElement>('#steps li')]
  const word = document.querySelector<HTMLElement>('#story-word')!
  let step = -1
  const setStep = (n: number) => {
    if (n === step) return
    const first = step < 0
    step = n
    steps.forEach((l, i) => l.classList.toggle('on', i === n))
    const w = Object.fromEntries(story.weights.map((_, i) => [i, PARTS[n].includes(i) ? 1 : 0]))
    const d = calm() || first ? 0 : .7
    gsap.to(story.weights, { ...w, duration: d, ease: 'power2.out', overwrite: true })
    gsap.to(story.pose, { ...POSES[n], duration: d * 2, ease: 'power3.inOut', overwrite: 'auto' })
    gsap.killTweensOf(word)
    if (!d) { word.textContent = WORDS[n]; return }
    gsap.timeline()
      .to(word, { yPercent: -12, opacity: 0, duration: .18, ease: 'power2.in' })
      .call(() => { word.textContent = WORDS[n] })
      .fromTo(word, { yPercent: 14 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'power3.out' })
  }
  story.pose.dim = 1
  setStep(0)

  ScrollTrigger.create({
    trigger: '#story', start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      const p = s.progress * 4
      setStep(Math.min(3, Math.floor(p)))
      steps.forEach((l, i) => l.style.setProperty('--p', String(gsap.utils.clamp(0, 1, p - i))))
    },
  })

  // gsap.matchMedia desfaz tudo sozinho se a preferência do sistema mudar
  const mm = gsap.matchMedia()
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const l = lenis = new Lenis({ lerp: .11, anchors: true })
    l.on('scroll', ScrollTrigger.update)
    const raf = (t: number) => l.raf(t * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    /* entrada */
    const wide = matchMedia('(min-width: 861px) and (min-aspect-ratio: 1/1)').matches
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } })
    tl.from('.word path', { yPercent: 60, opacity: 0, duration: 1.1, stagger: .07 }, 0)
      .from('.just .ln > span', { yPercent: 105, duration: .9, stagger: .09 }, .45)
      .from('.lede .ln > span', { yPercent: 105, duration: .8, stagger: .07 }, .75)
      .from('.offer > *', { x: 30, opacity: 0, duration: .8, stagger: .08 }, .8)
      .from('.bar > *', { y: -24, opacity: 0, duration: .7, stagger: .06, clearProps: 'transform,opacity' }, .5)
      .from('.pager, .next, .ghost-swoosh, .dots', { opacity: 0, duration: .8 }, .95)
      .from('.track .card', { y: 60, opacity: 0, duration: .8, stagger: .08, clearProps: 'transform,opacity' }, .8)

    // o tênis entra quando o 3D está pronto, ou com a foto se ele demorar
    let gone = false
    const enter = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } })
      .from('.shoe', { x: () => innerWidth * .28, y: -80, rotation: 14, opacity: 0, duration: 1.3 }, 0)
      .from(hero.pose, { yaw: -Math.PI, duration: 2, ease: 'power3.out' }, 0)
    Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(() => { if (!gone) enter.play() })

    /* o tênis e a palavra seguem o ponteiro em profundidades diferentes */
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
    const root = document.querySelector<HTMLElement>('.hero')!
    const lx = gsap.quickTo(hero.pose, 'lookX', { duration: .9, ease: 'power3' }), ly = gsap.quickTo(hero.pose, 'lookY', { duration: .9, ease: 'power3' })
    const wx = gsap.quickTo('.word', 'x', { duration: 1.2, ease: 'power3' }), sx = gsap.quickTo('.shade', 'x', { duration: 1, ease: 'power3' })
    const move = (e: PointerEvent) => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5
      lx(x * .3); ly(y * .12); wx(x * -22); sx(x * -26)
    }
    const leave = () => { lx(0); ly(0); wx(0); sx(0) }
    if (fine) { root.addEventListener('pointermove', move); root.addEventListener('pointerleave', leave) }

    /* parallax ao sair do hero */
    if (wide) gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
      .to('.word', { yPercent: 26, ease: 'none' }, 0).to('.just, .lede', { y: 60, ease: 'none' }, 0)

    gsap.from('.shop-head > *', { y: 40, opacity: 0, duration: .9, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.shop', start: 'top 75%' } })
    gsap.from('.grid', { y: 70, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.grid', start: 'top 85%' } })
    gsap.from(custom.pose, { yaw: -Math.PI, duration: 1.8, ease: 'power3.out', scrollTrigger: { trigger: '#customize', start: 'top 60%' } })

    return () => {
      gone = true
      gsap.ticker.remove(raf)
      l.destroy()
      lenis = null
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerleave', leave)
    }
  })
  document.fonts.ready.then(() => ScrollTrigger.refresh())
}
