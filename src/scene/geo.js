import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Axes: +X front of the engine, +Y up, +Z exhaust side. One unit is 100 mm.
export const V = (x, y, z) => new THREE.Vector3(x, y, z)
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler()

export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
  g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(1, 1, 1)))

const clean = (g) => {
  g = g.index ? g.toNonIndexed() : g
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  return g
}
/** Merge and project texture coordinates from each face's main axis, so grain has one scale everywhere. */
export function merge(...list) {
  const g = mergeGeometries(list.flat(Infinity).filter(Boolean).map(clean))
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(), b = V(), c = V()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
    const n = b.clone().sub(a).cross(c.clone().sub(a)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z)
    ;[a, b, c].forEach((v, k) => {
      const [s, t] = x > y && x > z ? [v.z, v.y] : y > z ? [v.x, v.z] : [v.x, v.y]
      uv[(i + k) * 2] = s * 0.5; uv[(i + k) * 2 + 1] = t * 0.5
    })
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

export const box = (w, h, d, x = 0, y = 0, z = 0, r = 0.03) =>
  at(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), x, y, z)
export const cyl = (r, len, axis = 'x', x = 0, y = 0, z = 0, r2 = r, seg = 36) => {
  const g = new THREE.CylinderGeometry(r2, r, len, seg)
  return axis === 'x' ? at(g, x, y, z, 0, 0, -Math.PI / 2) : axis === 'z' ? at(g, x, y, z, Math.PI / 2) : at(g, x, y, z)
}
/** Turned part: pts are [radius, position along the axis]. */
export const turn = (pts, axis = 'x', x = 0, y = 0, z = 0, seg = 40) => {
  const g = toCreasedNormals(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(r, 1e-4), h)), seg), 0.5)
  return axis === 'x' ? at(g, x, y, z, 0, 0, -Math.PI / 2) : axis === 'z' ? at(g, x, y, z, Math.PI / 2) : at(g, x, y, z)
}
export const bar = (a, b, r, seg = 12, r2 = r) => {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), seg)
  return g.applyMatrix4(M.compose(a.clone().addScaledVector(d, 0.5), Q.setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)))
}
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal')

/** Tube along a curve; radius may be a function of 0..1. */
export function tube(c, radius, seg = 48, round = 18, cap = true) {
  if (Array.isArray(c)) c = curve(c)
  const f = c.computeFrenetFrames(seg, false), pos = [], idx = [], rf = typeof radius === 'function' ? radius : () => radius
  for (let i = 0; i <= seg; i++) {
    const p = c.getPointAt(i / seg), r = rf(i / seg)
    for (let j = 0; j <= round; j++) {
      const a = (j / round) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r, n = f.normals[i], b = f.binormals[i]
      pos.push(p.x + n.x * x + b.x * y, p.y + n.y * x + b.y * y, p.z + n.z * x + b.z * y)
      if (i && j) { const w = round + 1, q = i * w + j; idx.push(q - w - 1, q - w, q - 1, q - 1, q - w, q) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  // Close the shading seam where the ring meets itself.
  const n = g.attributes.normal
  for (let i = 0; i <= seg; i++) { const a = i * (round + 1), b = a + round, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z) }
  if (!cap) return g
  const end = (t) => { const d = new THREE.CircleGeometry(rf(t) * 0.999, round), tan = c.getTangentAt(t).multiplyScalar(t ? 1 : -1); return d.applyMatrix4(M.compose(c.getPointAt(t), Q.setFromUnitVectors(V(0, 0, 1), tan), V(1, 1, 1))) }
  return merge(g, end(0), end(1))
}
/** Ring (clamp, flange, bead) around a curve at t. */
export const collar = (c, t, r, w = 0.09, seg = 28) => {
  if (Array.isArray(c)) c = curve(c)
  const p = c.getPointAt(t), d = c.getTangentAt(t).multiplyScalar(w / 2)
  return bar(p.clone().sub(d), p.clone().add(d), r, seg)
}

export function rrect(w, h, r, cx = 0, cy = 0, n = 6) {
  const out = []
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
    for (let i = 0; i <= n; i++) { const a = ((a0 + i / n) * Math.PI) / 2; out.push([cx + sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r]) }
  return out
}
function prism(pts, len, { bevel = 0.03, holes = [], curveSegments = 28 } = {}, flip) {
  const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(...flip(a, b))))
  for (const h of holes) {
    const p = new THREE.Path()
    if (Array.isArray(h[0])) p.setFromPoints(h.map(([a, b]) => new THREE.Vector2(...flip(a, b))))
    else { const [a, b] = flip(h[0], h[1]); p.absarc(a, b, h[2], 0, Math.PI * 2) }
    s.holes.push(p)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: len - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments })
  return toCreasedNormals(g.translate(0, 0, bevel), 0.6)
}
/** Outline in [z, y], extruded along X. */
export const prismX = (pts, x0, x1, o) => prism(pts, x1 - x0, o, (z, y) => [-z, y]).rotateY(Math.PI / 2).translate(x0, 0, 0)
/** Outline in [x, z], extruded along Y. */
export const prismY = (pts, y0, y1, o) => prism(pts, y1 - y0, o, (x, z) => [x, -z]).rotateX(-Math.PI / 2).translate(0, y0, 0)

/** Scroll-shaped housing in the YZ plane. dir and rot aim the open end. */
export function volutePath({ x, y, z, R, r0, r1, dir, rot, out = 0.5 }) {
  const pts = [], n = 40, sweep = Math.PI * 1.86
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = rot - dir * sweep * (1 - t), rr = R + (r0 + (r1 - r0) * t) * 0.85
    pts.push(V(x, y + Math.cos(a) * rr, z + Math.sin(a) * rr))
  }
  const tan = V(0, -Math.sin(rot) * dir, Math.cos(rot) * dir), last = pts[n]
  for (const k of [0.5, 1]) pts.push(last.clone().addScaledVector(tan, out * k))
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  const bend = 1 - out / c.getLength()
  return { c, radius: (t) => r0 + (r1 - r0) * Math.min(1, t / bend), end: pts[pts.length - 1] }
}

/** Closed belt or chain path in [z, y] around the outside of a set of pulleys [z, y, r]. */
export function wrap(pulleys, n = 240) {
  const p = pulleys.flatMap(([z, y, r]) => Array.from({ length: 72 }, (_, i) => [z + r * Math.cos((i / 36) * Math.PI), y + r * Math.sin((i / 36) * Math.PI)]))
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q) } h.pop(); return h }
  const hull = [...half(p), ...half([...p].reverse())]
  const L = [0]; for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const length = L[hull.length]
  const pointAt = (s) => {
    s = ((s % length) + length) % length
    let lo = 0, hi = hull.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; L[m] <= s ? (lo = m) : (hi = m) }
    const a = hull[lo], b = hull[(lo + 1) % hull.length], t = (s - L[lo]) / (L[lo + 1] - L[lo] || 1)
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]
  }
  return { length, pointAt, pts: Array.from({ length: n }, (_, i) => pointAt((i / n) * length).slice(0, 2)) }
}
export const swell = (pts, d) => { // push a counter-clockwise outline outwards
  const n = pts.length
  return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [p[0] + (ty / l) * d, p[1] - (tx / l) * d] })
}

/** Bladed wheel on the X axis. */
export function impeller(r, depth, blades, twist, flip = 1) {
  const g = [turn([[0.02, -depth * 0.1], [r * 0.98, -depth * 0.1], [r * 0.98, 0], [r * 0.5, depth * 0.3], [r * 0.26, depth * 0.95], [r * 0.12, depth * 1.12], [0, depth * 1.14]], 'x')]
  for (let b = 0; b < blades; b++) {
    const pos = [], idx = [], n = 7, short = b % 2 ? 0.62 : 1
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = depth * (1 - t) * short, ang = (b / blades) * Math.PI * 2 + twist * (1 - t) * (1 - t)
      const inner = r * (0.2 + 0.72 * t * t), outer = Math.max(inner + 0.01, r * (0.72 + 0.28 * Math.pow(t, 0.7)))
      for (const rr of [inner, outer]) pos.push(x, Math.cos(ang) * rr, Math.sin(ang) * rr)
      if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1, q, q - 1, q - 2, q + 1, q - 1, q) }
    }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setIndex(idx)
    const nf = f.toNonIndexed(); nf.computeVertexNormals(); g.push(nf)
  }
  const m = merge(g); return flip < 0 ? m.rotateY(Math.PI) : m
}
export const hexBolt = () => merge(at(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 16), 0, 0.01), at(new THREE.CylinderGeometry(0.042, 0.045, 0.06, 6), 0, 0.05))
export const spring = (r, h, turns, wire) => tube(new THREE.CatmullRomCurve3(Array.from({ length: turns * 10 + 1 }, (_, i) => V(Math.cos((i / 5) * Math.PI) * r, (i / (turns * 10)) * h, Math.sin((i / 5) * Math.PI) * r))), wire, turns * 14, 6, false)
