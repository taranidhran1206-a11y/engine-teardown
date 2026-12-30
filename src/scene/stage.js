import * as THREE from 'three'
import { buildEngine, cylX } from './engine.js'
import { buildVee } from './vee.js'
import { makeEnvironment } from './materials.js'
import { makeFlow } from './flow.js'
import { sim, step, car } from '../sim.js'
import { updateAudio } from '../audio.js'
import { get, setState, useStore } from '../store.js'
import { paintOf } from '../paints.js'

const listeners = new Set()
export const onFrame = (f) => (listeners.add(f), () => listeners.delete(f))

const SHELL = new Set(['block', 'head', 'camcover', 'topcover', 'timingcover', 'pan', 'frontcover', 'frontmanifold', 'rearmanifold', 'manifold', 'flywheel', 'mounts', 'heatshield', 'liners', 'coils', 'harness', 'camcaps'])
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const LABELS = ['topcover', 'coils', 'camcover', 'intakecam', 'head', 'pistons', 'block', 'crank', 'pan', 'chain', 'timingcover', 'flywheel', 'frontturbine', 'rearcompressor', 'frontdownpipe', 'manifold', 'cooler', 'chargepipe', 'airbox', 'damper', 'gasket']

/** Each page can restyle the stage: colours, label set, teardown style and grouping. */
const paintLook = (s) => { const p = paintOf(s.paint); return { floor: p.bg, ink: p.ink, accent: p.id === 'saopaulo' ? '#ff2a1a' : p.hot } }

// Lids that turn to glass when their own system is singled out, so the works behind them show.
const LIDS = new Set(['timingcover', 'topcover', 'camcover'])
const faded = (p, s) => p.id !== s.selected && ((s.xray && SHELL.has(p.id)) || (s.isolated === p.group && s.explode < 0.3 && (LIDS.has(p.id) || p.lid)))
const hushed = (p, s) => s.isolated && p.group !== s.isolated && p.id !== s.selected

export function createStage(canvas, labelRoot, svg, { theme = paintLook, labelSet = LABELS, labelText = (p) => ['', p.name], near = false, regroup, strip, focus = false, ghostly = 0.09, plan = false } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  let ratio = Math.min(devicePixelRatio || 1, 2)

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 160)
  const eng = car.banks ? buildVee(car) : buildEngine(); regroup?.(eng.parts); scene.add(eng.root)
  const flow = makeFlow(eng.paths, cylX); scene.add(flow.mesh)
  const key = new THREE.DirectionalLight('#fff4e4', 2.6); key.position.set(7, 13, 8); key.castShadow = true
  key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = 3; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 12, bottom: -9, near: 1, far: 40 }); scene.add(key, key.target)
  const rim = new THREE.DirectionalLight('#dfeaff', 1.1); rim.position.set(-8, 6, -9); scene.add(rim)

  // Turntable: a soft shadow catcher with a measuring ring.
  const floor = new THREE.Group(); scene.add(floor)
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.ShadowMaterial({ opacity: 0.28 })); catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; floor.add(catcher)
  const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, toneMapped: false })
  const flat = (g) => { const m = new THREE.Mesh(g, ringMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; floor.add(m); return m }
  flat(new THREE.RingGeometry(5.7, 5.74, 160))
  const tick = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 1), ringMat, 72), d = new THREE.Object3D()
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, l = i % 6 ? 0.14 : 0.34; d.position.set(Math.sin(a) * (5.74 + l / 2), 0.004, Math.cos(a) * (5.74 + l / 2)); d.rotation.set(-Math.PI / 2, 0, a); d.scale.set(1, l, 1); d.updateMatrix(); tick.setMatrixAt(i, d.matrix) }
  floor.add(tick)

  if (plan) { // drawing-board marks: a dashed inner circle and two centre lines
    for (let i = 0; i < 60; i++) flat(new THREE.RingGeometry(3.98, 4.01, 4, 1, (i / 60) * Math.PI * 2, 0.06))
    for (const a of [0, Math.PI / 2]) { const m = flat(new THREE.PlaneGeometry(13.4, 0.022)); m.rotation.z = a }
  }

  let env
  const setPaint = () => { const p = theme(get()); env?.dispose(); env = makeEnvironment(renderer, p.floor); if (p.cover) eng.mat.cover.color.set(p.cover); scene.environment = env.texture; scene.environmentIntensity = 0.78; ringMat.color.set(p.ink); accent.set(p.accent); look() }

  // Highlight, isolate and x-ray are material swaps, so the originals stay untouched.
  const accent = new THREE.Color(), hi = new Map()
  const ghost = new THREE.MeshStandardMaterial({ color: '#8b9094', metalness: 0.2, roughness: 0.4, transparent: true, opacity: ghostly, depthWrite: false })
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfd6da', metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.17, depthWrite: false })
  const fades = new Map(), fadeOf = (p, base) => { const k = p.id + base.uuid; if (!fades.has(k)) { const c = base.clone(); c.transparent = true; fades.set(k, c) } const m = fades.get(k); m.opacity = base.opacity * (1 - THREE.MathUtils.smoothstep(p.gone, 0.3, 1)); if (m.emissive) { m.emissive.copy(base.emissive); m.emissiveIntensity = base.emissiveIntensity } m.color.copy(base.color); return m }
  const lit = (base) => { if (!hi.has(base)) hi.set(base, base.clone()); const m = hi.get(base); if (m.emissive) { m.emissive.copy(accent); m.emissiveIntensity = 0.55 } return m }
  function dress(p, s = get()) {
    const on = s.selected || s.hovered, gone = p.gone || 0
    const dim = hushed(p, s) || (focus && s.selected && p.id !== s.selected) || (s.peek && p.group !== s.peek && !s.selected && !s.isolated), see = faded(p, s)
    p.g.visible = gone < 1
    for (const m of p.meshes) {
      const base = dim ? ghost : p.id === on ? lit(m.userData.base) : see ? glass : m.userData.base
      m.material = gone > 0 ? fadeOf(p, base) : base
      m.castShadow = !dim && !see && gone < 0.5 && !m.userData.decal; if (m.userData.decal) m.visible = !dim && !see
    }
  }
  function look() { const s = get(); for (const p of eng.parts) dress(p, s); flow.mesh.visible = s.flow; eng.flags.burn = s.burn }

  /** Strip-down: each layer lifts off, fades and is gone, until only the running gear is left. */
  function stripTo(t, s) {
    for (const p of eng.parts) {
      const w = strip(p); if (!w) continue
      const f = p.id === s.selected ? 0 : Math.min(1, Math.max(0, (t - w.from) / (w.to - w.from))), e = f * f * (3 - 2 * f)
      p.g.position.copy(w.dir).multiplyScalar(e); if (f !== (p.gone || 0)) { p.gone = f; dress(p, s) }
    }
  }
  setPaint()
  const unsub = useStore.subscribe((s, o) => { if (s.paint !== o.paint || s.dark !== o.dark) setPaint(); else if (s.peek !== o.peek || s.burn !== o.burn || s.selected !== o.selected || s.isolated !== o.isolated || s.hovered !== o.hovered || s.xray !== o.xray || s.explode < 0.3 !== o.explode < 0.3 || s.flow !== o.flow) look() })

  // ── Camera
  const cam = { az: 0.78, el: 0.3, zoom: 1, vaz: 0, vel: 0, dist: 30, target: new THREE.Vector3(0, 1.4, 0) }
  let W = 1, H = 1, pad = { l: 0, r: 0, t: 0, b: 0 }
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height)
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false)
    const cs = getComputedStyle(canvas.parentElement), v = (k) => parseFloat(cs.getPropertyValue(k)) || 0
    pad = { l: v('--pl'), r: v('--pr'), t: v('--pt'), b: v('--pb') }
    camera.aspect = W / H; camera.setViewOffset(W, H, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, W, H); camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas.parentElement); resize()
  let shown = 0, idle = 0, settled = false
  // How much room the engine needs: assembled, and stripped to its running gear.
  const room = (b) => { const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), w = Math.hypot(s.x, s.z); return { hh: s.y * 0.52 + w * 0.02, hw: w * (W < 700 ? 0.46 : 0.41), x: c.x, y: c.y, z: c.z, floor: b.min.y - 0.12 } }
  let whole = { hh: 3.45, hw: 4.8, x: 0.25, y: 1.4, z: 0, floor: -1.95 }, core = { hh: 2.6, hw: 4.2, x: -0.05, y: 1.15, z: 0, floor: -1.6 }
  if (eng.frame) { const b = new THREE.Box3(); for (const p of eng.parts) if (p.layer === null) b.union(p.box); whole = room(eng.frame); core = room(b); core.hh += 0.5 }
  const goal = new THREE.Vector3(), frameBox = new THREE.Box3(), one = new THREE.Box3(), ext = new THREE.Vector3()
  function moveCamera(dt) {
    const s = get(); shown += (s.explode - shown) * (1 - Math.exp(-dt * 5)); if (Math.abs(s.explode - shown) < 0.0005) shown = s.explode
    idle += dt
    if (!drag) { cam.az += cam.vaz * dt; cam.el += cam.vel * dt; cam.vaz *= Math.exp(-dt * 4); cam.vel *= Math.exp(-dt * 4); if (s.spin && idle > 1.2) cam.az += dt * 0.11 }
    cam.el = Math.min(1.35, Math.max(-0.12, cam.el))
    const k = THREE.MathUtils.smoothstep(shown, 0, 1), tan = Math.tan((camera.fov * Math.PI) / 360)
    const bare = strip ? THREE.MathUtils.smoothstep(shown, 0.55, 1) : 0
    let hh = strip ? THREE.MathUtils.lerp(whole.hh, core.hh, bare) : THREE.MathUtils.lerp(3.45, 7.35, k), hw = strip ? THREE.MathUtils.lerp(whole.hw, core.hw, bare) : THREE.MathUtils.lerp(4.8, 6.6, k)
    goal.set(strip ? THREE.MathUtils.lerp(whole.x, core.x, bare) : 0.25, strip ? THREE.MathUtils.lerp(whole.y, core.y, bare) : THREE.MathUtils.lerp(1.4, 3.15, k), strip ? THREE.MathUtils.lerp(whole.z, core.z, bare) : 0)
    if (near && W - pad.l - pad.r > 560) { hh *= 1.14; hw *= 1.27 } // leave a margin for the names
    if (s.isolated) { // frame just that system, wherever the teardown has put it
      frameBox.makeEmpty(); for (const p of eng.parts) if (p.group === s.isolated && !(p.gone > 0.5)) frameBox.union(one.copy(p.box).translate(p.g.position))
      if (!frameBox.isEmpty()) { frameBox.getCenter(goal); frameBox.getSize(ext) } hh = ext.y * 0.56 + Math.hypot(ext.x, ext.z) * 0.14 + 0.5; hw = Math.hypot(ext.x, ext.z) * 0.52 + 0.4
    }
    const free = [Math.max(120, W - pad.l - pad.r), Math.max(120, H - pad.t - pad.b)]
    if (s.labels && !near && free[0] > 560) hw *= 1 + Math.max(0, (960 - free[0]) / 600) // leave room for the names
    const want = Math.max((hh / tan) * (H / free[1]), (hw / (tan * camera.aspect)) * (W / free[0])) / cam.zoom
    cam.dist = settled ? cam.dist + (want - cam.dist) * (1 - Math.exp(-dt * 6)) : want; settled = W > 50
    cam.target.lerp(goal, 1 - Math.exp(-dt * 6))
    camera.position.set(Math.sin(cam.az) * Math.cos(cam.el), Math.sin(cam.el), Math.cos(cam.az) * Math.cos(cam.el)).multiplyScalar(cam.dist).add(cam.target)
    if (sim.spray && !calm) { const q = 0.035 * sim.spray * (cam.dist / 30); camera.position.x += (Math.random() - 0.5) * q; camera.position.y += (Math.random() - 0.5) * q }
    camera.lookAt(cam.target); camera.updateMatrixWorld()
    floor.position.y = strip ? THREE.MathUtils.lerp(whole.floor, core.floor, bare) : -1.95 - 2.1 * k
    key.target.position.copy(cam.target)
  }

  // ── Pointer: drag to turn, pinch or wheel to zoom, tap to pick
  let drag = null; const touch = new Map()
  const ray = new THREE.Raycaster(), at = new THREE.Vector2()
  const pick = (e) => {
    const r = canvas.getBoundingClientRect(); at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera)
    const s = get(), ok = (p) => !hushed(p, s) && !faded(p, s) && !(p.gone > 0.4)
    return ray.intersectObjects(eng.parts.filter(ok).flatMap((p) => p.meshes), false)[0]?.object.userData.part
  }
  const down = (e) => { canvas.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, moved: 0, gap: 0 }; idle = 0 }
  const move = (e) => {
    if (!drag) { if (e.pointerType === 'mouse') hoverAt = e; return }
    touch.set(e.pointerId, [e.clientX, e.clientY]); idle = 0
    if (touch.size > 1) { const [a, b] = [...touch.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.gap) cam.zoom = Math.min(3.4, Math.max(0.6, (cam.zoom * g) / drag.gap)); drag.gap = g; drag.moved = 99; return }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy)
    cam.az -= dx * 0.0062; cam.el += dy * 0.005; cam.vaz = -dx * 0.16; cam.vel = dy * 0.1
  }
  const up = (e) => { const tap = drag && drag.moved < 6 && touch.size === 1; touch.delete(e.pointerId); if (!touch.size) drag = null; else drag.gap = 0; if (tap && e.type === 'pointerup') { const p = pick(e); setState({ selected: p && p.id !== get().selected ? p.id : null, hovered: null }) } }
  const wheel = (e) => { e.preventDefault(); idle = 0; cam.zoom = Math.min(3.4, Math.max(0.6, cam.zoom * Math.exp(-e.deltaY * 0.0011))) }
  let hoverAt = null, hoverWait = 0
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('pointerleave', () => { hoverAt = null; if (get().hovered) setState({ hovered: null }) })

  // ── Labels: names set in two columns beside the engine, tied to their parts by a line
  const NS = 'http://www.w3.org/2000/svg', byId = Object.fromEntries(eng.parts.map((p) => [p.id, p]))
  const labels = (typeof labelSet === 'function' ? labelSet(eng.parts) : labelSet).map((id) => {
    const el = document.createElement('button'), ln = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle')
    const [code, name] = labelText(byId[id]); if (code) { const i = document.createElement('i'); i.textContent = code; el.append(i) } el.append(name); el.className = 'tag'; el.tabIndex = -1; dot.setAttribute('r', 2.6); el.onclick = () => setState({ selected: get().selected === id ? null : id })
    labelRoot.append(el); svg.append(ln, dot); return { id, p: byId[id], el, ln, dot, y: null, w: 0 }
  })
  const v = new THREE.Vector3()
  function drawLabels() {
    const s = get(), fw = W - pad.l - pad.r, cols = fw > 560 && H - pad.t - pad.b > 260, mid = pad.l + fw / 2, L = [], R = []
    for (const l of labels) {
      const hidden = strip ? l.p.gone > 0.3 || shown < (l.p.label ?? strip.after?.[l.id] ?? 0) : shown < 0.45 && ['pistons', 'crank', 'intakecam', 'gasket', 'chain', 'cooler', 'coils'].includes(l.id) && !s.xray
      l.on = (s.labels && cols && !hidden && !(s.isolated && l.p.group !== s.isolated) && !(focus && s.selected)) || (l.id === s.selected && cols)
      if (!l.on) { l.el.style.display = l.ln.style.display = l.dot.style.display = 'none'; l.y = null; continue }
      v.copy(l.p.anchor).add(l.p.g.position).project(camera); l.x = ((v.x + 1) / 2) * W; l.ay = ((1 - v.y) / 2) * H
      l.w ||= l.el.offsetWidth; (l.x < mid ? L : R).push(l)
    }
    const top = pad.t + 14, gap = 23, side = labelRoot.nextElementSibling?.matches('.side') ? labelRoot.nextElementSibling : null
    const pedals = canvas.parentElement.querySelector('.controls'), floorR = pedals && !s.selected ? Math.min(H - pad.b - 14, pedals.offsetTop - 14) : H - pad.b - 14 // keep names off the car and the pedals
    const floorL = side && !s.selected ? Math.min(H - pad.b - 14, side.offsetTop - 14) : H - pad.b - 14
    for (const [col, left] of [[L, true], [R, false]]) {
      col.sort((a, b) => a.ay - b.ay)
      const edge = near && col.length ? (left ? Math.min(...col.map((l) => l.x)) - 44 : Math.max(...col.map((l) => l.x)) + 44) : null
      const bottom = left ? floorL : floorR
      let y = top; for (const l of col) { l.ty = Math.max(y, l.ay); y = l.ty + gap }
      let over = y - gap - bottom; if (over > 0) for (let i = col.length - 1; i >= 0; i--) { const lim = bottom - (col.length - 1 - i) * gap; col[i].ty = Math.min(col[i].ty, lim) }
      for (const l of col) {
        const fresh = l.y == null; if (fresh || l.left !== left) { l.y = l.ty; l.left = left; l.el.style.display = 'block'; l.ln.style.display = l.dot.style.display = '' }
        l.y += (l.ty - l.y) * 0.25
        let ex = left ? pad.l + 10 : W - pad.r - 10 - l.w
        if (edge != null) ex = left ? Math.max(pad.l + 14, edge - l.w) : Math.min(W - pad.r - 14 - l.w, edge)
        const tx = left ? ex + l.w + 6 : ex - 6
        l.el.style.transform = `translate(${ex.toFixed(1)}px,${(l.y - 11).toFixed(1)}px)`
        l.ln.setAttribute('d', `M${tx.toFixed(1)} ${l.y.toFixed(1)}H${(tx + (left ? 16 : -16)).toFixed(1)}L${l.x.toFixed(1)} ${l.ay.toFixed(1)}`)
        l.dot.setAttribute('cx', l.x.toFixed(1)); l.dot.setAttribute('cy', l.ay.toFixed(1))
        const sel = l.id === s.selected; l.el.classList.toggle('sel', sel); l.ln.classList.toggle('sel', sel); l.dot.classList.toggle('sel', sel)
      }
    }
  }

  // ── Loop
  let last = performance.now(), raf, slowFrames = 0, frames = 0
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.12, raw); last = now
    const s = get()
    for (let left = Math.min(0.25, raw); left > 0; left -= 0.02) step(Math.min(left, 0.02), s.slow, s.paused)
    updateAudio(s.sound, s.voice, raw)
    if (document.hidden) return
    eng.pose(dt, s.slow, s.paused); moveCamera(dt); strip ? stripTo(shown, s) : eng.explode(shown)
    if (s.flow) flow.step(dt)
    if (hoverAt && (hoverWait -= dt) < 0) { hoverWait = 0.12; const p = pick(hoverAt); hoverAt = null; canvas.style.cursor = p ? 'pointer' : ''; if ((p?.id ?? null) !== s.hovered) setState({ hovered: p?.id ?? null }) }
    renderer.render(scene, camera); drawLabels()
    for (const f of listeners) f(dt, shown)
    // Drop resolution on machines that cannot keep up.
    if (++frames > 40 && raw < 0.4) { slowFrames = raw > 0.034 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 50 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); slowFrames = 0; resize() } }
  }
  raf = requestAnimationFrame(frame)
  return { parts: eng.parts, pieces: eng.pieces, cam, resize, renderer, dispose() { cancelAnimationFrame(raf); unsub(); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss() } }
}
