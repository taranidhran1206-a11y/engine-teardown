import * as THREE from 'three'
import { sim } from '../sim.js'
import { V } from './geo.js'

// Air in blue, compressed air in orange, cooled charge in blue again, exhaust in red.
const C = { cold: new THREE.Color('#2f9bff'), hot: new THREE.Color('#ff8a1f'), burnt: new THREE.Color('#ff2d1a') }

function inlineLanes(paths, cylX) {
  const { p1, p2, c1, c2, ports, frontExhaust: fe, rearExhaust: re } = paths
  const cooled = ports.map((c, i) => new THREE.CatmullRomCurve3([V(2.5, 2.9, -2.05), V((2.5 + cylX(i)) / 2, 2.95, -2.3), V(cylX(i), 2.9, -2.1), ...c.getPoints(4), V(cylX(i), 2.5, -0.5), V(cylX(i), 2.2, -0.15)]))
  return [
    { c: p1, n: 26, r: 0.17, col: C.cold }, { c: p2, n: 46, r: 0.17, col: C.cold },
    { c: c1, n: 90, r: 0.17, col: C.hot }, { c: c2, n: 44, r: 0.13, col: C.hot },
    ...cooled.map((c) => ({ c, n: 20, r: 0.13, col: C.cold })),
    ...[fe, re].flatMap((e) => [...e.runners.map((c) => ({ c, n: 14, r: 0.1, col: C.burnt })), { c: e.pipe, n: 70, r: 0.17, col: C.burnt }]),
  ]
}

export function makeFlow(paths, cylX) {
  const lanes = paths.lanes ? paths.lanes.map((l) => ({ ...l, col: C[l.kind] })) : inlineLanes(paths, cylX)
  const total = lanes.reduce((s, l) => s + l.n, 0)
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, transparent: true, opacity: 0.92 }), total)
  mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.raycast = () => {}
  const dots = []
  for (const l of lanes) {
    const len = l.c.getLength(), lut = l.c.getSpacedPoints(80)
    for (let i = 0; i < l.n; i++) {
      const a = Math.random() * 7, r = Math.sqrt(Math.random()) * l.r
      dots.push({ lut, len, t: (i + Math.random()) / l.n, off: V(Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 2.3) * r) })
      mesh.setColorAt(dots.length - 1, l.col)
    }
  }
  const m = new THREE.Matrix4(), p = V(0, 0, 0)
  return {
    mesh,
    step(dt) {
      const v = sim.rpm > 0 ? 0.7 + 5.5 * (sim.rpm / 7200) * (0.35 + 0.65 * sim.load) : 0
      dots.forEach((d, i) => {
        d.t = (d.t + (v * dt) / d.len) % 1
        const f = d.t * 80, k = Math.floor(f)
        p.lerpVectors(d.lut[k], d.lut[k + 1], f - k).add(d.off)
        const s = sim.rpm > 0 ? 1 : 0.6
        m.makeScale(s, s, s).setPosition(p); mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
