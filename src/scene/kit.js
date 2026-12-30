import * as THREE from 'three'
import { V, hexBolt } from './geo.js'
import { sim } from '../sim.js'
import { makeMaterials } from './materials.js'

const DEG = Math.PI / 180
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

/** What every engine is assembled with: named parts, single and repeated pieces, bolts, and the things that turn. */
export function makeKit() {
  const mat = makeMaterials(), root = new THREE.Group(), parts = [], tick = [], flags = { burn: true }, dummy = new THREE.Object3D()
  const spinX = [], camSpin = [], shafts = [] // [group, belt ratio]; half-speed groups; turbo shafts
  let belt = 0, shaft = 0, shaft2 = 0

  /** move = full exploded offset; win = when in the 0..1 teardown it travels. */
  function part(id, name, group, move, win, info, live) {
    const g = new THREE.Group(); root.add(g)
    const p = { id, name, group, g, move: V(...move), win, info, live, meshes: [], pieces: 0 }
    g.userData.part = p; parts.push(p); return p
  }
  const add = (p, geo, m, parent = p.g) => {
    const mesh = new THREE.Mesh(geo, mat[m]); mesh.castShadow = mesh.receiveShadow = true
    mesh.userData = { part: p, base: mat[m] }; parent.add(mesh); p.meshes.push(mesh); p.pieces++; return mesh
  }
  const UP = V(0, 1, 0), dirV = V(0, 0, 0)
  const place = (mesh, i, { p, d, s = 1, sy }) => {
    dummy.position.set(...p); dummy.quaternion.identity()
    if (d) dummy.quaternion.setFromUnitVectors(UP, dirV.set(...d).normalize())
    dummy.scale.set(s, sy ?? s, s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix)
  }
  const many = (p, geo, m, items, parent = p.g) => {
    const mesh = new THREE.InstancedMesh(geo, mat[m], items.length); mesh.castShadow = mesh.receiveShadow = true
    mesh.userData = { part: p, base: mat[m] }; items.forEach((it, i) => place(mesh, i, it)); mesh.frustumCulled = false
    parent.add(mesh); p.meshes.push(mesh); p.pieces += items.length; return mesh
  }
  const bolt = hexBolt()
  const bolts = (p, list, m = 'steel', s = 1, parent) => many(p, bolt, m, list.map(([x, y, z, dx = 0, dy = 1, dz = 0]) => ({ p: [x, y, z], d: [dx, dy, dz], s })), parent)
  const line = (n, a, b) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))

  return {
    mat, root, parts, tick, flags, dummy, spinX, camSpin, shafts, part, add, many, place, bolts, bolt, line,
    /** Pose once, then measure: label anchors and framing come from the moving parts where they really sit. */
    settle() {
      for (const f of tick) f()
      root.updateMatrixWorld(true)
      for (const p of parts) { const b = new THREE.Box3(); if (p.g.children.length) b.setFromObject(p.g); p.anchor = b.getCenter(V(0, 0, 0)); p.box = b }
    },
    done: (paths, extra = {}) => ({
      root, parts, mat, paths, flags, ...extra,
      pieces: parts.reduce((n, p) => n + p.pieces, 0),
      pose(dt, slow, paused) {
        const a = -sim.theta * DEG
        if (!paused) { belt -= (sim.rpm * 6 * DEG * dt) / slow; const k = dt * (60 / Math.max(1, slow / 6)); shaft -= sim.turbo * k; shaft2 -= sim.second * k }
        for (const [g, k] of spinX) g.rotation.x = k === 1 ? a : belt * k
        for (const g of camSpin) g.rotation.x = a / 2
        for (const g of shafts) g.rotation.x = g.userData.second ? shaft2 : shaft
        for (const f of tick) f()
        mat.turbine.emissiveIntensity = Math.pow(sim.heat, 2.4) * 0.62; mat.manifold.emissiveIntensity = Math.pow(sim.heat, 2.8) * 0.4
      },
      explode(t) { for (const p of parts) p.g.position.copy(p.move).multiplyScalar(ease((t - p.win[0]) / (p.win[1] - p.win[0]))) },
    }),
  }
}
