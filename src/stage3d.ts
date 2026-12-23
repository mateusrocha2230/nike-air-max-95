import {
  ACESFilmicToneMapping, BufferAttribute, Color, DirectionalLight, Group, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator,
  Raycaster, Scene, Vector2, WebGLRenderer, type BufferGeometry, type InterleavedBufferAttribute,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import gsap from 'gsap'
import { BASE, type Palette } from './data'
import { PAD, TILT, type Host } from './host'
import { recolor, SHOE_W, THUMB_H, THUMB_W, useSnapshots } from './recolor'

type Finish = 'mesh' | 'suede' | 'leather' | 'lace' | 'rubber' | 'air' | 'thread'
/** Peça do modelo -> zona de cor do site, acabamento e tom relativo. */
const PARTS: Record<string, [zone: number, finish: Finish, tone?: number]> = {
  'Sole': [0, 'rubber'], 'Sole Grip.019': [0, 'rubber', .7], 'Toe Cap': [1, 'suede'], 'Shoe Base': [2, 'mesh'],
  'Strip 1': [3, 'suede'], 'Strip 2': [4, 'suede'], 'Strip 3': [5, 'leather'], 'Strip 4': [6, 'leather'], 'Strip 4.001': [7, 'leather'],
  'Strip 1.004': [2, 'mesh'], 'Strip 1.001': [2, 'leather'], 'Straps.002': [7, 'lace'], 'Middle Strap': [7, 'lace'], 'Laces': [7, 'lace'], 'Tounge': [7, 'lace'],
  'Inner Fabric': [7, 'suede'], 'Swoosh': [8, 'leather'], 'Air Bubble': [9, 'air'],
}
const THREAD: Record<string, number> = { '001': 1, '002': 1, '003': 4, '004': 2, '005': 2, '006': 5, '007': 6, '008': 2, '009': 2, '010': 4, '011': 5, '012': 6, '013': 7 }
const ROUGH: Record<Finish, number> = { mesh: .85, suede: .95, leather: .62, lace: .8, rubber: .5, air: .08, thread: .8 }

/** Relevo e grão dos tecidos, calculados na placa de vídeo (o modelo não traz texturas). */
const HEIGHT: Partial<Record<Finish, string>> = {
  mesh: `vec2 q=(an.x>an.y&&an.x>an.z?p.zy:an.y>an.z?p.xz:p.xy)*30.; q.x+=.5*mod(floor(q.y),2.); vec2 c=fract(q)-.5; hole=1.-smoothstep(.2,.34,length(c)); hole*=1.-smoothstep(.35,.9,length(fwidth(q))); return -hole*.006;`,
  suede: `return (fbm(p*70.)*.0045)*fade(p,70.);`,
  leather: `return (fbm(p*42.)*.0022)*fade(p,42.);`,
  lace: `vec2 q=(an.y>an.x?p.xz:p.zy)*46.; return (sin(q.x*3.14)*sin(q.y*3.14)*.003)*fade(p,46.);`,
}
const NOISE = `
varying vec3 vObj; varying vec3 vObjN; float hole=0.;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.6+vn(p*2.3)*.4; }
float fade(vec3 p,float k){ return 1.-smoothstep(.5,1.6,length(fwidth(p))*k); }`

function material(finish: Finish) {
  const m = new MeshPhysicalMaterial({ roughness: ROUGH[finish], vertexColors: true })
  if (finish === 'suede') { m.sheen = .12; m.sheenRoughness = .6; m.sheenColor = new Color(.35, .35, .35) }
  if (finish === 'air') { m.clearcoat = 1; m.clearcoatRoughness = .05; m.envMapIntensity = 1.8 }
  const height = HEIGHT[finish]
  if (!height) return m
  m.customProgramCacheKey = () => finish
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position; vObjN=normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nfloat relief(vec3 p){ vec3 an=abs(vObjN); ${height} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h=relief(vObj); vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1);
          vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*${(1).toFixed(1)}*unit; normal=normalize(abs(det)*normal-g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { relief(vObj); diffuseColor.rgb*=1.-.72*hole; ${finish === 'suede' ? 'diffuseColor.rgb*=.9+.2*fbm(vObj*26.);' : ''} }`)
      .replace('void main() {', `const float unit=${UNIT.toFixed(1)};\nvoid main() {`)
  }
  return m
}
/** Tamanho do modelo em unidades da foto (1600 de largura). */
const UNIT = 452

/** O que é preciso para desenhar um quadro; todo Host serve. */
type Shot = Pick<Host, 'el' | 'ctx' | 'pose' | 'weights' | 'palette' | 'fromPalette' | 'castShadow'>

/** A luz do estúdio clareia os tons médios; compensa para a cor na tela bater com a escolhida. */
function tint(c: Color, hex: string | null, zone: number) {
  c.set(hex ?? BASE[zone])
  if (!hex) return
  const k = 1 + .55 * Math.min(1, (c.r + c.g + c.b) * 1.5)
  c.setRGB(c.r ** k, c.g ** k, c.b ** k)
}

function toFloat(g: BufferGeometry) {
  for (const k of ['position', 'normal'] as const) {
    const a = g.getAttribute(k) as BufferAttribute | InterleavedBufferAttribute
    const f = new Float32Array(a.count * 3)
    for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i) }
    g.setAttribute(k, new BufferAttribute(f, 3))
  }
}

/** Um único renderer WebGL para a página: cada Host visível é desenhado e copiado para o seu canvas 2D. */
export async function startStage(hosts: Host[]) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'img/air-max-95.glb')
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(1)
  renderer.setScissorTest(true)
  renderer.setClearColor(0, 0)
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), .04)
  scene.environment = env.texture
  scene.environmentIntensity = .5
  const light = (x: number, y: number, z: number, i: number) => { const l = new DirectionalLight(0xffffff, i); l.position.set(x, y, z); scene.add(l) }
  light(-.5, 1, .9, 2.4); light(1, .5, -.8, 1.1); light(.3, -1, .6, .5)

  const spin = new Group(), tilt = new Group()
  tilt.add(spin); scene.add(tilt)
  tilt.position.set(-62, 18, 0) // alinha com a posição do tênis na referência
  gltf.scene.updateMatrixWorld(true)
  const parts: { mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>; zone: number; tone: number; thread: boolean }[] = []
  gltf.scene.traverse(o => {
    if (!(o instanceof Mesh)) return
    // o loader troca espaços e tira pontos dos nomes; o nome original fica em userData
    const name: string = (o.userData.name ?? o.name).replace(/_/g, ' ')
    const st = /^Stiches\.?(\d+)/.exec(name)
    const def = st ? [THREAD[st[1]] ?? 7, 'thread'] as const : Object.entries(PARTS).find(([k]) => k.replace(/\./g, '') === name.replace(/\./g, ''))?.[1]
    if (!def) return console.warn('Peça sem cor:', name)
    const g = o.geometry as BufferGeometry
    toFloat(g)
    g.applyMatrix4(o.matrixWorld)
    const mesh = new Mesh(g, material(def[1]))
    mesh.scale.setScalar(UNIT)
    mesh.position.set(-.035 * UNIT, -.8 * UNIT, -.03 * UNIT)
    spin.add(mesh)
    parts.push({ mesh, zone: def[0], tone: def[2] ?? 1, thread: !!st })
  })

  const cam = new PerspectiveCamera(14, 1, 100, 20000)
  const ghost = new Color('#c9c6b8'), a = new Color(), b = new Color(), white = new Color('#fff')
  let bw = 0, bh = 0

  const place = (h: Shot) => {
    const p = h.pose, aspect = h.el.width / h.el.height
    tilt.rotation.set(p.pitch + p.lookY, 0, p.tilt)
    spin.rotation.y = p.yaw + p.lookX - Math.PI / 2
    cam.aspect = aspect
    cam.position.z = SHOE_W * (1 + PAD * 2) / p.zoom / aspect / 2 / Math.tan(cam.fov * Math.PI / 360)
    cam.updateProjectionMatrix()
  }
  const ray = new Raycaster()
  for (const h of hosts) h.pick = (u, v) => {
    place(h)
    scene.updateMatrixWorld(true)
    ray.setFromCamera(new Vector2(u * 2 - 1, 1 - v * 2), cam)
    const hit = ray.intersectObjects(parts.map(p => p.mesh))[0]
    return hit ? parts.find(p => p.mesh === hit.object)!.zone : null
  }

  const draw = (h: Shot) => {
    const { width: w, height: ht } = h.el
    if (w > bw || ht > bh) {
      bw = Math.max(bw, w); bh = Math.max(bh, ht)
      renderer.setSize(bw, bh, false)
    }
    renderer.setViewport(0, 0, w, ht)
    renderer.setScissor(0, 0, w, ht)
    const p = h.pose
    for (const { mesh, zone, tone, thread } of parts) {
      tint(a, h.fromPalette[zone], zone)
      tint(b, h.palette[zone], zone)
      a.lerp(b, p.mix).multiplyScalar(tone)
      if (thread) a.lerp(white, a.r + a.g + a.b < .5 ? .1 : 0).multiplyScalar(a.r + a.g + a.b < .5 ? 1 : .6)
      if (p.dim) a.lerp(ghost, p.dim * (1 - h.weights[zone]) * .92)
      mesh.material.color.copy(a)
    }
    place(h)
    renderer.clear()
    renderer.render(scene, cam)
    h.ctx.clearRect(0, 0, w, ht)
    h.ctx.drawImage(renderer.domElement, 0, bh - ht, w, ht, 0, 0, w, ht)
    h.castShadow()
  }

  /** Retrato de perfil para as miniaturas, sem a folga usada para girar. */
  const snapshot = (palette: Palette) => {
    const el = document.createElement('canvas')
    el.width = THUMB_W; el.height = THUMB_H
    draw({
      el, ctx: el.getContext('2d')!, palette, fromPalette: palette, weights: [], castShadow() {},
      pose: { yaw: 0, pitch: 0, lookX: 0, lookY: 0, tilt: TILT, zoom: 1 + PAD * 2, mix: 1, dim: 0 },
    })
    return el
  }

  const tick = () => {
    for (const h of hosts) {
      if (!h.visible || !h.el.width) continue
      const p = h.pose
      const sig = `${h.version}|${[p.yaw + p.lookX, p.pitch + p.lookY, p.tilt, p.zoom, p.mix, p.dim, ...h.weights].map(n => n.toFixed(4)).join()}`
      if (sig === h.last) continue // nada mudou: não gasta GPU
      draw(h)
      h.last = sig
      h.live = true
    }
  }
  gsap.ticker.add(tick)

  const stop = () => {
    gsap.ticker.remove(tick)
    useSnapshots(null)
    for (const h of hosts) { h.live = false; h.pick = null; h.to = recolor(h.palette); h.flat() }
    for (const { mesh } of parts) { mesh.geometry.dispose(); mesh.material.dispose() }
    env.dispose(); pmrem.dispose(); renderer.dispose()
  }
  // se a GPU derrubar o contexto, volta para a foto em 2D
  renderer.domElement.addEventListener('webglcontextlost', stop, { once: true })
  return { stop, snapshot }
}
