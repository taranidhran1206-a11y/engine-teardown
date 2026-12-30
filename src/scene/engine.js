import * as THREE from 'three'
import { V, at, merge, box, cyl, turn, bar, tube, curve, collar, rrect, prismX, prismY, volutePath, wrap, swell, impeller, spring } from './geo.js'
import { sim, cycle, pinY, lift, flame, LOBE, REDLINE, strokeOf } from '../sim.js'
import { CARS } from '../cars.js'
import { makeKit } from './kit.js'

export const GROUPS = [
  { id: 'block', name: 'Block and sump' },
  { id: 'crank', name: 'Crank train' },
  { id: 'head', name: 'Cylinder head' },
  { id: 'timing', name: 'Timing drive' },
  { id: 'turbo', name: 'Turbos and exhaust' },
  { id: 'intake', name: 'Intake and cooling' },
  { id: 'fuel', name: 'Fuel and ignition' },
  { id: 'aux', name: 'Front accessories' },
]

const { fireAt: FIRE_AT, throw: THROW, rod: ROD } = CARS.m4
const PITCH = 0.91, BORE = 0.42, DECK = 2.2
export const cylX = (c) => 2.275 - c * PITCH
const SIX = [0, 1, 2, 3, 4, 5]
const DEG = Math.PI / 180, NITROUS = new THREE.Color('#5aa8ff') // the flame burns blue-white on nitrous
const CAM_Y = 3.36, CAM_Z = 0.58

export function buildEngine() {
  const kit = makeKit(), { root, parts, tick, mat, flags, part, add, many, place, bolts, bolt, line, dummy, spinX, camSpin, shafts } = kit, paths = {}

  // ───────────────────────── Block and sump
  {
    const outline = rrect(5.72, 1.92, 0.16), bores = SIX.map((c) => [cylX(c), 0, BORE + 0.035])
    const jacket = SIX.flatMap((c) => [[cylX(c) - 0.25, 0.62, 0.05], [cylX(c) + 0.25, 0.62, 0.05], [cylX(c) - 0.25, -0.62, 0.05], [cylX(c) + 0.25, -0.62, 0.05]])
    const p = part('block', 'Cylinder block', 'block', [0, 0, 0], [0, 1], 'Closed-deck aluminium crankcase: the bores are tied together at the top so they stay round under boost. Everything else bolts to it.', () => (sim.phase === 'running' ? 'Running' : 'Cold'))
    const g = [prismY(outline, 0.72, DECK - 0.05, { bevel: 0.02, holes: bores })]
    // Crankcase: two skirts and seven bulkheads that carry the main bearings.
    const skirt = (s) => [[0.8, 0.78], [0.96, 0.78], [1.06, 0.3], [1.1, -0.5], [0.98, -0.5], [0.94, 0.28]].map(([z, y]) => [z * s, y])
    g.push(prismX(skirt(1), -2.86, 2.86), prismX(skirt(-1).reverse(), -2.86, 2.86))
    for (let i = 0; i <= 6; i++) {
      const x = 2.73 - i * PITCH
      const arch = [[-1, 0.76], [-1.0, 0], [-0.31, 0], ...line(13, 180, 0).map((a) => [Math.cos(a * DEG) * 0.31, Math.sin(a * DEG) * 0.31]), [1.0, 0], [1, 0.76]]
      g.push(prismX(arch, x - 0.09, x + 0.09, { bevel: 0.01 }))
    }
    for (const s of [1, -1]) {
      for (const x of line(13, -2.7, 2.7)) g.push(box(0.07, 1.25, 0.12, x, 1.4, s * 0.98, 0.02))
      g.push(box(5.7, 0.09, 0.14, 0, 1.1, s * 0.99), box(5.7, 0.09, 0.14, 0, 1.75, s * 0.99), box(5.76, 0.12, 0.16, 0, -0.44, s * 1.08))
      for (const x of line(4, -2.1, 2.1)) g.push(cyl(0.17, 0.12, 'z', x, 0.45, s * 1.07))
    }
    add(p, merge(g), 'cast')
    add(p, merge(prismY(outline, DECK - 0.05, DECK, { bevel: 0, holes: [...bores, ...jacket] })), 'machined')
    const l = part('liners', 'Cylinder bores', 'block', [0, 0, 0], [0, 1], 'Six bores, 84 mm across with a 90 mm stroke, for 2,993 cc. The walls carry a sprayed iron coating instead of separate liners.', () => '84 × 90 mm')
    add(l, merge(SIX.map((c) => turn([[BORE, 0.7], [BORE, DECK - 0.002], [BORE + 0.036, DECK - 0.002], [BORE + 0.036, 0.7], [BORE, 0.7]], 'y', cylX(c)))), 'steel')
    l.pieces = 6
    const plugs = part('coreplugs', 'Core plugs', 'block', [0, 0, 0.7], [0.55, 0.8], 'Steel cups that seal the casting holes left over from the sand cores.')
    many(plugs, merge(turn([[0, 0.02], [0.1, 0.02], [0.125, 0.05], [0.14, 0.05], [0.14, 0]], 'y')), 'gold', line(4, -2.1, 2.1).map((x) => ({ p: [x, 0.45, 1.12], d: [0, 0, 1] })))

    const caps = part('maincaps', 'Main bearing caps', 'block', [0, -1.55, 0], [0.66, 0.95], 'Seven caps clamp the crankshaft into the block. Each one takes the full firing load of its neighbours.', () => `${Math.round(sim.load * 100)} % load`)
    add(caps, merge(SIX.concat(6).map((i) => { const x = 2.73 - i * PITCH; return prismX([[0.62, -0.02], [0.62, -0.3], [0.38, -0.5], [-0.38, -0.5], [-0.62, -0.3], [-0.62, -0.02], [-0.31, -0.02], ...line(11, 180, 360).map((a) => [Math.cos(a * DEG) * 0.31, Math.sin(a * DEG) * 0.31 - 0.02])], x - 0.1, x + 0.1, { bevel: 0.015 }) })), 'dark')
    caps.pieces = 7
    bolts(caps, SIX.concat(6).flatMap((i) => [[2.73 - i * PITCH, -0.36, 0.5, 0, -1, 0], [2.73 - i * PITCH, -0.36, -0.5, 0, -1, 0]]))

    const pan = part('pan', 'Oil pan', 'block', [0, -2.2, 0], [0.55, 0.9], 'Holds the oil and hides a two-stage pickup, so the pump keeps drinking through long, hard corners.', () => (sim.rpm > 200 ? `${(1.4 + sim.rpm / 1700).toFixed(1)} bar oil` : 'Drained back'))
    const deep = [[1.02, -0.56], [0.92, -1.0], [0.8, -1.62], [-0.8, -1.62], [-0.92, -1.0], [-1.02, -0.56]], shallow = [[1.02, -0.56], [0.92, -0.92], [0.75, -1.08], [-0.75, -1.08], [-0.92, -0.92], [-1.02, -0.56]]
    add(pan, merge(prismX(deep, 0.35, 2.7, { bevel: 0.09 }), prismX(shallow, -2.7, 0.5, { bevel: 0.06 }), box(5.76, 0.09, 2.28, 0, -0.55, 0),
      line(8, 0.62, 2.45).map((x) => box(0.045, 0.1, 1.5, x, -1.65, 0, 0.02)), line(9, -2.5, 0.1).map((x) => box(0.045, 0.08, 1.4, x, -1.1, 0, 0.02)),
      line(6, 0.7, 2.35).map((x) => [box(0.05, 0.9, 0.12, x, -1.15, 0.86, 0.02), box(0.05, 0.9, 0.12, x, -1.15, -0.86, 0.02)])), 'castDark')
    add(pan, merge(cyl(0.12, 0.1, 'x', 0.33, -1.42, 0, 0.12, 6)), 'gold')
    bolts(pan, line(12, -2.7, 2.7).flatMap((x) => [[x, -0.61, 1.08, 0, -1, 0], [x, -0.61, -1.08, 0, -1, 0]]))
    const gsk = part('gasket', 'Head gasket', 'block', [0, 2.0, 0], [0.6, 0.88], 'Layered steel, pressed between block and head. It seals six combustion chambers, oil and coolant in under a millimetre.')
    add(gsk, merge(prismY(rrect(5.66, 1.86, 0.14), DECK, DECK + 0.04, { bevel: 0, holes: [...SIX.map((c) => [cylX(c), 0, BORE + 0.02]), ...jacket] })), 'copper')

    const filt = part('oilfilter', 'Oil filter and cooler', 'block', [0.3, 0, -2.1], [0.42, 0.7], 'Filter housing with an oil-to-water heat exchanger stacked beneath it, tucked under the intake.', () => `${Math.round(24 + sim.heat * 94)} °C`)
    add(filt, merge(box(0.7, 0.55, 0.32, 1.7, 1.3, -1.15, 0.06), line(7, 0.72, 1.0).map((y) => box(0.8, 0.025, 0.42, 1.7, y, -1.24, 0.01)), box(0.72, 0.3, 0.36, 1.7, 0.86, -1.22, 0.04)), 'cast')
    add(filt, merge(turn([[0, 0.5], [0.16, 0.5], [0.2, 0.46], [0.25, 0.4], [0.27, 0], [0, 0]], 'z', 1.7, 1.42, -1.75), Array.from({ length: 12 }, (_, i) => box(0.05, 0.05, 0.34, 1.7 + Math.cos(i * 30 * DEG) * 0.26, 1.42 + Math.sin(i * 30 * DEG) * 0.26, -1.53, 0.01))), 'plastic')
    const st = part('starter', 'Starter motor', 'block', [-0.5, -0.3, -1.9], [0.4, 0.68], 'Throws a small pinion into the flywheel ring gear and spins the engine to about 240 rpm until it fires.', () => (sim.phase === 'cranking' ? 'Cranking' : 'Disengaged'))
    add(st, merge(turn([[0, -0.5], [0.24, -0.5], [0.27, -0.46], [0.27, 0.35], [0.2, 0.42], [0, 0.42]], 'x', -2.25, 0.35, -1.38), cyl(0.13, 0.7, 'x', -2.2, 0.72, -1.42)), 'dark')
    add(st, merge(turn([[0, -0.3], [0.2, -0.3], [0.3, 0.1], [0.3, 0.2], [0, 0.2]], 'x', -2.86, 0.35, -1.38), box(0.12, 0.5, 0.6, -2.9, 0.45, -1.28)), 'cast')
    const mt = part('mounts', 'Engine mounts', 'block', [0, -0.7, 0], [0.5, 0.75], 'Two arms and hydraulic mounts hold the engine to the front axle carrier.')
    for (const s of [1, -1]) {
      add(mt, merge(prismX([[1.05, 0.05], [1.95, -0.62], [1.95, -0.8], [1.05, -0.4]].map(([z, y]) => [z * s, y])[s > 0 ? 'slice' : 'reverse'](), -0.05, 0.55, { bevel: 0.03 }), box(0.7, 0.55, 0.08, 0.25, -0.15, s * 1.12)), 'castDark')
      add(mt, merge(turn([[0, 0], [0.3, 0], [0.34, -0.1], [0.34, -0.35], [0.26, -0.45], [0, -0.45]], 'y', 0.25, -0.8, s * 1.75)), 'rubber')
    }
  }

  // ───────────────────────── Crank train
  {
    const pinAt = (c) => (FIRE_AT[c] % 360) * DEG // pin angle measured the way the crank turns
    const p = part('crank', 'Crankshaft', 'crank', [0, -1.1, 0], [0.66, 0.95], 'Forged steel, seven main bearings, six throws set 120 degrees apart. Paired throws cancel each other, which is why a straight-six runs so smoothly.', () => `${Math.round(sim.rpm)} rpm`)
    const spin = new THREE.Group(); p.g.add(spin); spinX.push([spin, 1])
    const g = [], bright = []
    for (let i = 0; i <= 6; i++) bright.push(cyl(0.27, 0.32, 'x', 2.73 - i * PITCH))
    for (const c of SIX) {
      const a = pinAt(c), dy = Math.cos(a), dz = Math.sin(a), x = cylX(c)
      bright.push(cyl(0.235, 0.32, 'x', x, dy * THROW, dz * THROW))
      const web = []
      for (const d of line(9, -90, 90)) web.push([Math.sin(d * DEG) * 0.29, THROW + Math.cos(d * DEG) * 0.27])
      web.push([0.36, 0.02]); for (const d of line(11, 105, 255)) web.push([Math.sin(d * DEG) * 0.66, Math.cos(d * DEG) * 0.66]); web.push([-0.36, 0.02])
      for (const s of [-1, 1]) g.push(prismX(web, -0.07, 0.07, { bevel: 0.025 }).rotateX(a).translate(x + s * 0.23, 0, 0))
    }
    bright.push(cyl(0.2, 0.7, 'x', 3.15), cyl(0.3, 0.3, 'x', -3.05))
    add(p, merge(g), 'forged', spin); add(p, merge(bright), 'machined', spin)

    const rods = part('rods', 'Connecting rods', 'crank', [0, 1.55, 0], [0.62, 0.9], 'Forged I-beam rods. At the red line each one reverses direction 240 times a second.', () => `${(2 * 0.09 * sim.rpm / 60).toFixed(1)} m/s piston`)
    const beam = [[-0.1, 0.24], [-0.075, ROD - 0.14], [0.075, ROD - 0.14], [0.1, 0.24]]
    const rodG = merge(prismX(beam.map(([z, y]) => [z, y]).reverse(), -0.035, 0.035, { bevel: 0.01 }), prismX([[-0.13, 0.22], [-0.095, ROD - 0.13], [-0.055, ROD - 0.13], [-0.08, 0.22]].reverse(), -0.08, 0.08, { bevel: 0.01 }), prismX([[0.08, 0.22], [0.055, ROD - 0.13], [0.095, ROD - 0.13], [0.13, 0.22]].reverse(), -0.08, 0.08, { bevel: 0.01 }),
      turn([[0.24, -0.14], [0.33, -0.14], [0.33, 0.14], [0.24, 0.14], [0.24, -0.14]], 'x'), turn([[0.105, -0.12], [0.17, -0.12], [0.17, 0.12], [0.105, 0.12], [0.105, -0.12]], 'x', 0, ROD), box(0.22, 0.42, 0.11, 0, -0.02, 0.31), box(0.22, 0.42, 0.11, 0, -0.02, -0.31))
    const rodM = SIX.map(() => add(rods, rodG, 'steel'))
    const pis = part('pistons', 'Pistons', 'crank', [0, 2.0, 0], [0.6, 0.88], 'Forged pistons with three rings each. Cooling jets spray oil up at their undersides; the crowns are dished for a 9.3:1 compression ratio.', () => `Cyl 1 ${strokeOf(cycle(0)).toLowerCase()}`)
    const pg = merge(turn([[0, 0.3], [0.2, 0.3], [0.27, 0.33], [0.405, 0.33], [0.412, 0.31], [0.412, 0.27], [0.385, 0.268], [0.385, 0.235], [0.412, 0.233], [0.412, 0.19], [0.385, 0.188], [0.385, 0.155], [0.412, 0.153], [0.412, 0.11], [0.385, 0.108], [0.385, 0.06], [0.412, 0.058], [0.412, 0.0], [0.36, 0.0], [0.35, 0.18], [0, 0.2]], 'y'),
      prismX([[-0.408, 0.02], [-0.408, -0.3], [-0.36, -0.3], [-0.34, 0.02]].reverse(), -0.2, 0.2, { bevel: 0.01 }), prismX([[0.34, 0.02], [0.36, -0.3], [0.408, -0.3], [0.408, 0.02]].reverse(), -0.2, 0.2, { bevel: 0.01 }), box(0.12, 0.26, 0.3, 0.2, 0, 0), box(0.12, 0.26, 0.3, -0.2, 0, 0))
    const rings = merge([0.25, 0.17, 0.085].map((y) => turn([[0.38, -0.014], [0.418, -0.014], [0.418, 0.014], [0.38, 0.014], [0.38, -0.014]], 'y', 0, y)), cyl(0.1, 0.62, 'x'))
    const pisM = SIX.map((c) => { const g = new THREE.Group(); g.position.x = cylX(c); pis.g.add(g); add(pis, pg, 'machined', g); add(pis, rings, 'dark', g); return g })
    pis.pieces = 30

    // Combustion: additive glow that sits on the piston crown.
    const fg = new THREE.SphereGeometry(0.37, 24, 16)
    const flames = SIX.map((c) => {
      const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: '#ff7a1c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
      m.position.x = cylX(c); m.raycast = () => {}; pis.g.add(m); return m
    })
    tick.push(() => {
      for (const c of SIX) {
        const d = cycle(c), a = d * DEG, py = pinY(d), qy = THROW * Math.cos(a), qz = -THROW * Math.sin(a)
        pisM[c].position.y = py
        rodM[c].position.set(cylX(c), qy, qz); rodM[c].rotation.x = Math.atan2(-qz, py - qy)
        const f = flame(d), m = flames[c], room = Math.max(0.09, 2.3 - (py + 0.33))
        m.visible = flags.burn && f > 0.02; m.material.opacity = f; m.scale.set(1, Math.min(1, room / 0.6), 1); m.position.y = py + 0.33 + Math.min(0.3, room * 0.45)
        m.material.color.setHSL(0.075 - 0.04 * (d / 130), 1, 0.45 + 0.3 * f); if (sim.spray) m.material.color.lerp(NITROUS, sim.spray * 0.8)
      }
    })

    const fly = part('flywheel', 'Flywheel and ring gear', 'crank', [-2.6, 0, 0], [0.3, 0.62], 'Evens out the six power pulses per two turns and carries the ring gear for the starter.', () => `${Math.round(sim.rpm)} rpm`)
    const fs = new THREE.Group(); fly.g.add(fs); spinX.push([fs, 1])
    add(fly, merge(turn([[0, -0.1], [1.28, -0.1], [1.34, -0.06], [1.34, 0.1], [1.2, 0.12], [0.5, 0.06], [0.42, 0.14], [0, 0.14]], 'x', -3.5, 0, 0, 72)), 'dark', fs)
    many(fly, merge(box(0.12, 0.07, 0.05, 0, 0, 0, 0.012)), 'steel', Array.from({ length: 110 }, (_, i) => { const a = (i / 110) * Math.PI * 2; return { p: [-3.46, Math.cos(a) * 1.35, Math.sin(a) * 1.35], d: [0, Math.cos(a), Math.sin(a)] } }), fs)
    many(fly, bolt, 'steel', Array.from({ length: 8 }, (_, i) => ({ p: [-3.6, Math.cos(i * 45 * DEG) * 0.3, Math.sin(i * 45 * DEG) * 0.3], d: [-1, 0, 0], s: 1.5 })), fs)
    many(fly, merge(cyl(0.09, 0.03, 'y')), 'gloss', Array.from({ length: 12 }, (_, i) => ({ p: [-3.61, Math.cos(i * 30 * DEG) * 0.92, Math.sin(i * 30 * DEG) * 0.92], d: [-1, 0, 0] })), fs)
    fly.pieces = 2 + 8

    const dmp = part('damper', 'Vibration damper', 'crank', [1.7, 0, 0], [0.34, 0.62], 'Two masses joined by rubber soak up crankshaft twist. Its outer rim drives the accessory belt.', () => `${Math.round(sim.rpm)} rpm`)
    const ds = new THREE.Group(); dmp.g.add(ds); spinX.push([ds, 1])
    add(dmp, merge(turn([[0, -0.1], [0.2, -0.1], [0.2, 0.1], [0.56, 0.02], [0.56, 0.12], [0.7, 0.12], [0.7, 0.08], ...line(9, 0.06, -0.12).flatMap((x, i) => [[i % 2 ? 0.7 : 0.66, x]]), [0.7, -0.14], [0, -0.14]], 'x', 3.32, 0, 0, 64)), 'dark', ds)
    many(dmp, merge(cyl(0.075, 0.02, 'y')), 'gloss', Array.from({ length: 6 }, (_, i) => ({ p: [3.385, Math.cos(i * 60 * DEG) * 0.4, Math.sin(i * 60 * DEG) * 0.4], d: [1, 0.13 * Math.cos(i * 60 * DEG), 0.13 * Math.sin(i * 60 * DEG)] })), ds)
    many(dmp, bolt, 'gold', [{ p: [3.4, 0, 0], d: [1, 0, 0], s: 3 }], ds); dmp.pieces = 3
  }

  // ───────────────────────── Cylinder head
  {
    const p = part('head', 'Cylinder head', 'head', [0, 2.35, 0], [0.5, 0.84], 'Four valves per cylinder, a central injector and cooling passages that BMW forms with 3D-printed sand cores.', () => `${Math.round(24 + sim.heat * 84)} °C`)
    const y0 = DECK + 0.04
    const U = [[1.0, y0], [1.0, 3.36], [0.88, 3.36], [0.86, 2.98], [-0.86, 2.98], [-0.88, 3.36], [-1.0, 3.36], [-1.0, y0]]
    const g = [prismX(U, -2.86, 2.86, { bevel: 0.02 }), box(0.1, 1.05, 1.96, 2.83, 2.84, 0), box(0.1, 1.05, 1.96, -2.83, 2.84, 0)]
    for (const c of SIX) {
      g.push(turn([[0.15, 0], [0.19, 0], [0.19, 0.78], [0.15, 0.78], [0.15, 0]], 'y', cylX(c), 2.96))
      g.push(prismX(rrect(0.16, 0.5, 0.06, 1.03, 2.66), cylX(c) - 0.38, cylX(c) + 0.38), prismX(rrect(0.16, 0.5, 0.06, -1.03, 2.74), cylX(c) - 0.38, cylX(c) + 0.38))
    }
    for (const s of [1, -1]) g.push(box(5.6, 0.07, 0.08, 0, 3.12, s * 1.02), box(5.6, 0.07, 0.08, 0, 2.36, s * 1.02))
    add(p, merge(g), 'cast')
    add(p, merge(SIX.flatMap((c) => [[0.16, 1.09, 2.66], [-0.16, 1.09, 2.66], [0.16, -1.09, 2.74], [-0.16, -1.09, 2.74]].map(([dx, z, y]) => cyl(0.12, 0.06, 'z', cylX(c) + dx, y, z)))), 'gloss')
    add(p, merge(SIX.map((c) => turn([[0, 0.07], [0.25, 0.05], [0.4, -0.004], [0.4, 0.09], [0, 0.09]], 'y', cylX(c), y0))), 'dark')
    p.pieces = 1
    const hb = part('headbolts', 'Head bolts', 'head', [0, 3.0, 0], [0.46, 0.8], 'Fourteen long bolts stretch like springs to keep the head clamped against combustion pressure.')
    many(hb, merge(cyl(0.05, 1.7, 'y', 0, -0.85), cyl(0.1, 0.12, 'y', 0, 0.04, 0, 0.1, 6)), 'dark', SIX.concat(6).flatMap((i) => [[0.72], [-0.72]].map(([z]) => ({ p: [2.73 - i * PITCH + (i === 0 ? -0.1 : i === 6 ? 0.1 : 0), 3.02, z] }))))

    // Valves: stems lean out towards the camshafts.
    const lean = 19 * DEG, L = 1.0
    const kinds = [
      { id: 'intake', s: -1, name: 'Intake valves', info: 'Two large valves per cylinder. On this engine they also act as the throttle: Valvetronic varies how far they open.' },
      { id: 'exhaust', s: 1, name: 'Exhaust valves', info: 'Let burnt gas out at up to about 1,000 °C. Hollow, sodium-filled stems carry the heat away from the heads.' },
    ]
    for (const k of kinds) {
      const axis = V(0, Math.cos(lean), Math.sin(lean) * k.s), foot = (c, j) => V(cylX(c) + (j ? 0.17 : -0.17), 2.27, 0.18 * k.s)
      const vp = part(`${k.id}valves`, k.name, 'head', [0, 2.35, k.s * 1.5], [0.44, 0.78], k.info, () => { const o = SIX.filter((c) => lift(cycle(c), k.id) > 0.06).map((c) => c + 1); return o.length ? `Open: cyl ${o.join(', ')}` : 'Closed' })
      const list = SIX.flatMap((c) => [0, 1].map((j) => ({ c, f: foot(c, j) }))), rv = k.id === 'intake' ? 0.16 : 0.14
      const vm = many(vp, merge(turn([[0, 0], [rv, 0], [rv, 0.02], [rv * 0.6, 0.07], [0.035, 0.17], [0.032, L], [0, L]], 'y', 0, 0, 0, 24)), k.id === 'intake' ? 'machined' : 'castDark', list.map(({ f }) => ({ p: f.toArray(), d: axis.toArray() })))
      const sp = many(vp, merge(spring(0.1, 1, 6, 0.017)), 'steel', list.map(({ f }) => ({ p: f.toArray(), d: axis.toArray(), s: 1, sy: 0.4 })))
      const rt = many(vp, merge(turn([[0, 0], [0.12, 0], [0.12, 0.03], [0.05, 0.05], [0, 0.05]], 'y', 0, 0, 0, 20)), 'gold', list.map(({ f }) => ({ p: f.toArray(), d: axis.toArray() })))
      const d = axis.toArray(), q = V(0, 0, 0)
      tick.push(() => {
        list.forEach(({ c, f }, i) => {
          const l = lift(cycle(c), k.id) * 0.13
          place(vm, i, { p: q.copy(f).addScaledVector(axis, -l).toArray(), d })
          place(sp, i, { p: q.copy(f).addScaledVector(axis, 0.56).toArray(), d, sy: 0.4 - l })
          place(rt, i, { p: q.copy(f).addScaledVector(axis, 0.95 - l).toArray(), d })
        })
        vm.instanceMatrix.needsUpdate = sp.instanceMatrix.needsUpdate = rt.instanceMatrix.needsUpdate = true
      })

      // Camshaft: base circle, one nose per valve, aimed so it pushes when the valve should open.
      const cp = part(`${k.id}cam`, k.id === 'intake' ? 'Intake camshaft' : 'Exhaust camshaft', 'head', [0, 3.35, k.s * 0.35], [0.4, 0.76], k.id === 'intake' ? 'Opens the intake valves through the Valvetronic levers. Turns at half crank speed.' : 'Opens the exhaust valves and drives the high-pressure fuel pumps. Turns at half crank speed.', () => `${Math.round(sim.rpm / 2)} rpm`)
      const cs = new THREE.Group(); cs.position.set(0, CAM_Y, CAM_Z * k.s); cp.g.add(cs); camSpin.push(cs)
      const down = Math.atan2(-axis.z, -axis.y), lobes = [], shaft = [cyl(0.085, 5.95, 'x', -0.06)]
      const egg = [...line(17, 100, 260).map((a) => [Math.sin(a * DEG) * 0.145, Math.cos(a * DEG) * 0.145]), ...line(9, -62, 62).map((a) => [Math.sin(a * DEG) * 0.06, 0.2 + Math.cos(a * DEG) * 0.06])]
      for (const c of SIX) {
        const nose = down + ((FIRE_AT[c] + LOBE[k.id]) / 2) * DEG
        for (const j of [-0.17, 0.17]) lobes.push(prismX(egg.map(([z, y]) => [z, y]).reverse(), -0.06, 0.06, { bevel: 0.008 }).rotateX(nose).translate(cylX(c) + j, 0, 0))
        shaft.push(cyl(0.115, 0.14, 'x', cylX(c)))
      }
      add(cp, merge(lobes), 'machined', cs); add(cp, merge(shaft), 'steel', cs); cp.pieces = 13
    }
    const cc = part('camcaps', 'Cam bearing caps', 'head', [0, 3.75, 0], [0.38, 0.74], 'Hold both camshafts down against the push of twenty-four valve springs.')
    const capG = merge(prismX([[0.2, 0], [0.2, 0.06], [0.13, 0.18], [-0.13, 0.18], [-0.2, 0.06], [-0.2, 0], [-0.12, 0], ...line(9, 180, 0).map((a) => [Math.cos(a * DEG) * 0.12, Math.sin(a * DEG) * 0.12])], -0.055, 0.055, { bevel: 0.01 }))
    many(cc, capG, 'cast', SIX.flatMap((c) => [1, -1].map((s) => ({ p: [cylX(c), CAM_Y, CAM_Z * s] }))))
    const vt = part('valvetronic', 'Valvetronic shaft', 'head', [0, 3.0, -2.1], [0.4, 0.74], 'An electric motor turns this eccentric shaft to set intake valve lift, so the engine can breathe without a closed throttle.', () => `${(0.3 + 9.4 * Math.max(sim.throttle, sim.rpm > 0 ? 0.04 : 0)).toFixed(1)} mm lift`)
    add(vt, merge(cyl(0.05, 5.3, 'x', 0, 3.22, -0.3), SIX.map((c) => cyl(0.085, 0.1, 'x', cylX(c), 3.24, -0.3))), 'steel')
    add(vt, merge(turn([[0, 0], [0.17, 0], [0.19, 0.04], [0.19, 0.48], [0.12, 0.54], [0, 0.54]], 'z', 0, 3.2, -1.5)), 'gloss'); vt.pieces = 8

    const cov = part('camcover', 'Cylinder head cover', 'head', [0, 4.15, 0], [0.32, 0.68], 'Seals the valvetrain and holds the crankcase ventilation channels. It is reshaped on the S58 to carry two high-pressure pumps.')
    const roof = [[1.02, 3.38], [1.02, 3.55], [0.92, 3.78], [0.74, 3.88], [0.36, 3.88], [0.28, 3.76], [-0.28, 3.76], [-0.36, 3.88], [-0.74, 3.88], [-0.92, 3.78], [-1.02, 3.55], [-1.02, 3.38]]
    add(cov, merge(prismX(roof, -2.88, 2.88, { bevel: 0.05 }), box(5.82, 0.08, 2.12, 0, 3.41, 0, 0.03), line(12, -2.6, 2.6).map((x) => [box(0.05, 0.06, 0.42, x, 3.9, 0.55, 0.02), box(0.05, 0.06, 0.42, x, 3.9, -0.55, 0.02)])), 'cover')
    add(cov, merge(turn([[0, 0], [0.2, 0], [0.24, 0.05], [0.24, 0.13], [0.2, 0.16], [0, 0.16]], 'y', 2.35, 3.9, 0.55), box(0.36, 0.07, 0.07, 2.35, 4.07, 0.55)), 'red')
    bolts(cov, line(9, -2.75, 2.75).flatMap((x) => [[x, 3.45, 1.03], [x, 3.45, -1.03]])); cov.pieces += 1
  }

  // ───────────────────────── Timing drive (at the back, against the flywheel)
  {
    const X0 = -2.99, r = 0.27, wheels = [[0, 0, r], [CAM_Z, CAM_Y, r * 2], [-CAM_Z, CAM_Y, r * 2]], path = wrap(wheels.map(([z, y, q]) => [z, y, q + 0.01]))
    const p = part('chain', 'Timing chain', 'timing', [-1.35, 0.9, 0], [0.42, 0.74], 'Ties the camshafts to the crank at exactly half speed. It lives at the flywheel end, where crank vibration is smallest.', () => `${((sim.rpm / 60) * Math.PI * 0.054).toFixed(1)} m/s`)
    const n = 2 * Math.round(path.length / 0.105 / 2), pitch = path.length / n
    const link = (w, h) => merge(box(0.016, h, pitch * 1.35, w, 0, 0, 0.007), box(0.016, h, pitch * 1.35, -w, 0, 0, 0.007), cyl(0.024, w * 2 + 0.02, 'x', 0, 0, pitch / 2, 0.024, 8))
    const mk = (geo, m) => many(p, geo, m, Array.from({ length: n / 2 }, () => ({ p: [0, 0, 0] })))
    const a = mk(link(0.055, 0.075), 'steel'), b = mk(link(0.036, 0.07), 'dark')
    tick.push(() => {
      const off = -(sim.theta * DEG) * r // follows the crank sprocket
      for (let i = 0; i < n; i++) {
        const [z, y, ang] = path.pointAt(i * pitch + off)
        dummy.position.set(X0, y, z); dummy.rotation.set(-ang, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); (i % 2 ? a : b).setMatrixAt(i >> 1, dummy.matrix)
      }
      a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true
    })
    const teeth = (R, N) => prismX(Array.from({ length: N * 4 }, (_, i) => { const q = -(i / (N * 4)) * Math.PI * 2, rr = i % 4 < 2 ? R + 0.025 : R - 0.03; return [Math.sin(q) * rr, Math.cos(q) * rr] }), -0.03, 0.03, { bevel: 0 })
    const v = part('vanos', 'VANOS units', 'timing', [-1.95, 2.2, 0], [0.36, 0.68], 'Oil pressure swings each camshaft against its sprocket, moving valve timing while the engine runs.', () => `${Math.round(sim.throttle * 38)}° advance`)
    for (const s of [1, -1]) {
      const g = new THREE.Group(); g.position.set(0, CAM_Y, CAM_Z * s); v.g.add(g); camSpin.push(g)
      add(v, merge(teeth(r * 2, 36).translate(X0, 0, 0)), 'dark', g)
      add(v, merge(turn([[0, -0.2], [0.14, -0.2], [0.16, -0.12], [0.38, -0.12], [0.41, -0.09], [0.41, -0.03], [0, -0.03]], 'x', X0)), s > 0 ? 'machined' : 'gold', g)
      many(v, bolt, 'dark', Array.from({ length: 5 }, (_, i) => ({ p: [X0 - 0.12, Math.cos(i * 72 * DEG) * 0.29, Math.sin(i * 72 * DEG) * 0.29], d: [-1, 0, 0] })), g)
    }
    v.pieces = 2
    const cs = part('cranksprocket', 'Crank sprocket', 'timing', [-0.9, -1.1, 0], [0.6, 0.92], 'Half the size of the cam sprockets: two crank turns for every cam turn.', () => `${Math.round(sim.rpm)} rpm`)
    const cg = new THREE.Group(); cs.g.add(cg); spinX.push([cg, 1]); add(cs, merge(teeth(r, 18).translate(X0, 0, 0), cyl(0.33, 0.05, 'x', X0 + 0.09)), 'gold', cg)
    const gd = part('guides', 'Chain guides and tensioner', 'timing', [-1.35, 0.9, 0], [0.4, 0.72], 'Plastic-faced rails steer the chain. Oil pressure pushes the tensioner rail to take up slack.')
    for (const s of [1, -1]) add(gd, merge(tube([[X0, 0.45, s * 0.42], [X0, 1.5, s * 0.72], [X0, 2.7, s * 1.02]], 0.05, 24, 10)), s > 0 ? 'plastic' : 'copper')
    add(gd, merge(cyl(0.09, 0.4, 'z', X0, 1.6, 0.98)), 'machined')

    const tc = part('timingcover', 'Rear timing cover', 'timing', [-2.0, 1.1, 0], [0.26, 0.58], 'Oil-tight lid over the chain drive, sandwiched between engine and gearbox.')
    const shell = wrap([[0, 0, 0.5], [CAM_Z, CAM_Y, 0.66], [-CAM_Z, CAM_Y, 0.66], [0.75, 0.2, 0.3], [-0.75, 0.2, 0.3]], 120).pts
    add(tc, merge(prismX(shell, -3.25, -3.2, { bevel: 0.015 }), prismX(shell, -3.2, -2.86, { bevel: 0, holes: [swell(shell, -0.07)] }), prismX(swell(shell, 0.08), -2.92, -2.86, { bevel: 0.01, holes: [swell(shell, -0.07)] }), [1, -1].map((s) => turn([[0, 0], [0.42, 0], [0.4, -0.09], [0.16, -0.12], [0, -0.12]], 'x', -3.23, CAM_Y, CAM_Z * s)), line(4, 1, 2.6).map((y) => box(0.05, 0.05, 1.3, -3.26, y, 0, 0.02))), 'castDark')
    bolts(tc, swell(shell, 0.03).filter((_, i) => i % 9 === 0).map(([z, y]) => [-2.92, y, z, -1, 0, 0]))
  }

  // ───────────────────────── Turbos and exhaust
  {
    const Y = 1.3, Z = 2.02
    const units = [{ k: 'front', x: 1.45, cyls: [0, 1, 2], out: [1.9, 0.1, 2.0] }, { k: 'rear', x: -1.15, cyls: [3, 4, 5], out: [-1.6, 0.1, 2.3] }]
    for (const u of units) {
      const F = u.k === 'front', word = F ? 'Front' : 'Rear', o = F ? 0.5 : 0, w = [0.16, 0.52]
      const range = F ? 'cylinders 1 to 3' : 'cylinders 4 to 6'
      const m = part(`${u.k}manifold`, `${word} exhaust manifold`, 'turbo', [F ? 0.3 : -0.4, 0.2, 1.35], [0.3, 0.62], `Short cast runners gather exhaust pulses from ${range}, evenly spaced 240 degrees apart, and aim them at one turbine.`, () => `${Math.round(30 + sim.heat * 880)} °C`)
      const inlet = V(u.x - 0.42, Y + 0.62, Z - 0.62), g = [], runners = []
      for (const c of u.cyls) {
        const pts = curve([[cylX(c), 2.66, 1.06], [cylX(c), 2.66, 1.24], [cylX(c) * 0.62 + inlet.x * 0.38, 2.52, 1.42], [inlet.x + (cylX(c) - inlet.x) * 0.18, 2.22, 1.42], [inlet.x, inlet.y, inlet.z]])
        g.push(tube(pts, (t) => 0.175 + 0.02 * t, 30, 18), prismX(rrect(0.08, 0.5, 0.03, 1.12, 2.66), cylX(c) - 0.36, cylX(c) + 0.36, { bevel: 0.015 })); runners.push(pts)
      }
      g.push(turn([[0, 0], [0.3, 0], [0.3, 0.08], [0.24, 0.12], [0.22, 0.42], [0, 0.42]], 'y', inlet.x, inlet.y - 0.02, inlet.z))
      add(m, merge(g), 'manifold')
      bolts(m, u.cyls.flatMap((c) => [[cylX(c) - 0.29, 2.84, 1.16, 0, 0, 1], [cylX(c) + 0.29, 2.84, 1.16, 0, 0, 1], [cylX(c) - 0.29, 2.48, 1.16, 0, 0, 1], [cylX(c) + 0.29, 2.48, 1.16, 0, 0, 1]]), 'copper')

      const th = part(`${u.k}turbine`, `${word} turbine housing`, 'turbo', [F ? -0.1 : -0.9, -0.2, 2.3], w, `Heat-proof steel scroll. It squeezes exhaust from ${range} onto the turbine wheel, and glows when you hold full load.`, () => `${Math.round(30 + sim.heat * 900)} °C`)
      const tv = volutePath({ x: u.x - 0.42, y: Y, z: Z, R: 0.36, r0: 0.1, r1: 0.23, dir: 1, rot: -Math.PI / 2, out: 0.42 })
      add(th, merge(tube(tv.c, tv.radius, 72, 18), turn([[0.32, 0.12], [0.44, 0.1], [0.44, -0.1], [0.36, -0.18], [0.36, -0.36], [0.43, -0.36], [0.43, -0.43], [0.31, -0.43], [0.31, 0.12]], 'x', u.x - 0.42, Y, Z), turn([[0.36, 0], [0.46, 0], [0.46, 0.08], [0.36, 0.08], [0.36, 0]], 'x', u.x - 0.3, Y, Z), collar(tv.c, 0.985, 0.3, 0.09)), 'turbine')
      const tw = part(`${u.k}turbinewheel`, `${word} turbine wheel`, 'turbo', [F ? 0.25 : -0.5, -0.2, 2.3], w, 'Nickel-alloy wheel spun by the exhaust. It shares one shaft with the compressor wheel at the other end.', () => `${(Math.round(sim.turbo * 165) * 1000).toLocaleString('en')} rpm`)
      const sg = new THREE.Group(); sg.position.set(u.x, Y, Z); tw.g.add(sg); shafts.push(sg)
      add(tw, impeller(0.3, 0.26, 11, 0.9, -1).translate(-0.34, 0, 0), 'hotBlades', sg); add(tw, merge(cyl(0.05, 0.8, 'x', 0.05)), 'steel', sg)
      const ch = part(`${u.k}core`, `${word} bearing housing`, 'turbo', [F ? 0.65 : -0.1, -0.2, 2.3], w, 'Oil-lubricated bearings with a water jacket, sitting between red-hot and merely warm.', () => (sim.rpm > 200 ? 'Oil fed' : 'Idle'))
      add(ch, merge(turn([[0.07, -0.2], [0.34, -0.2], [0.34, -0.14], [0.2, -0.1], [0.18, 0.02], [0.24, 0.08], [0.4, 0.1], [0.4, 0.16], [0.07, 0.16]], 'x', u.x, Y, Z), box(0.18, 0.26, 0.2, u.x - 0.02, Y + 0.2, Z), box(0.18, 0.26, 0.2, u.x - 0.02, Y - 0.2, Z)), 'iron')
      const cw = part(`${u.k}compwheel`, `${word} compressor wheel`, 'turbo', [F ? 1.05 : 0.3, -0.2, 2.3], w, 'Milled aluminium wheel that flings air outwards and packs it into the charge pipe.', () => `${(Math.round(sim.turbo * 165) * 1000).toLocaleString('en')} rpm`)
      const cg = new THREE.Group(); cg.position.set(u.x, Y, Z); cw.g.add(cg); shafts.push(cg)
      add(cw, impeller(0.33, 0.3, 12, -0.9).translate(0.24, 0, 0), 'blades', cg); many(cw, bolt, 'gold', [{ p: [0.58, 0, 0], d: [1, 0, 0], s: 1.1 }], cg)
      const co = part(`${u.k}compressor`, `${word} compressor housing`, 'turbo', [F ? 1.55 : 0.8, -0.2, 2.3], w, `Mono-scroll aluminium housing. Fresh air enters at the centre and leaves the scroll under boost.`, () => `${sim.boost.toFixed(2)} bar`)
      const cv = volutePath({ x: u.x + 0.42, y: Y, z: Z, R: 0.38, r0: 0.09, r1: 0.22, dir: -1, rot: Math.PI / 2, out: 0.42 })
      add(co, merge(tube(cv.c, cv.radius, 72, 18), turn([[0.35, -0.24], [0.52, -0.24], [0.52, -0.16], [0.44, -0.06], [0.42, 0.14], [0.31, 0.24], [0.3, 0.46], [0.33, 0.46], [0.33, 0.52], [0.26, 0.52], [0.26, 0.2], [0.35, 0.05], [0.35, -0.24]], 'x', u.x + 0.42, Y, Z), collar(cv.c, 0.985, 0.25, 0.08)), 'cast')
      bolts(co, Array.from({ length: 6 }, (_, i) => [u.x + 0.26, Y + Math.cos(i * 60 * DEG) * 0.47, Z + Math.sin(i * 60 * DEG) * 0.47, 1, 0, 0]))
      const wg = part(`${u.k}wastegate`, `${word} wastegate actuator`, 'turbo', [F ? 0.5 : -0.2, 0.5, 3.0], [0.12, 0.44], 'A small electric motor opens a flap that lets exhaust bypass the turbine, trimming boost precisely.', () => (sim.boost > 1.45 ? 'Trimming' : sim.rpm ? 'Shut' : 'Parked'))
      add(wg, merge(box(0.42, 0.3, 0.26, u.x + 0.05, Y + 0.62, Z + 0.42, 0.06), cyl(0.12, 0.2, 'z', u.x + 0.1, Y + 0.62, Z + 0.58)), 'plastic')
      add(wg, merge(bar(V(u.x - 0.15, Y + 0.6, Z + 0.5), V(u.x - 0.66, Y + 0.32, Z + 0.42), 0.025), cyl(0.06, 0.1, 'z', u.x - 0.66, Y + 0.32, Z + 0.4)), 'steel')
      const ln = part(`${u.k}lines`, `${word} turbo oil and coolant lines`, 'turbo', [o, 0.9, 1.7], [0.2, 0.5], 'Feed and drain pipes that keep the bearings alive after a hard run.', () => (sim.rpm > 200 ? `${(1.4 + sim.rpm / 1700).toFixed(1)} bar` : 'Drained back'))
      add(ln, merge(tube([[u.x, Y + 0.3, Z], [u.x, Y + 0.62, Z - 0.1], [u.x + 0.1, Y + 0.6, 1.5], [u.x + 0.15, 1.7, 1.02]], 0.035, 30, 10), tube([[u.x, Y - 0.3, Z], [u.x, 0.62, Z - 0.06], [u.x + 0.05, 0.3, 1.6], [u.x + 0.1, 0.15, 1.06]], 0.06, 30, 12)), 'steel')
      add(ln, merge(tube([[u.x + 0.08, Y + 0.3, Z - 0.05], [u.x + 0.18, Y + 0.72, Z - 0.2], [u.x + 0.3, 1.75, 1.45], [u.x + 0.34, 1.45, 1.02]], 0.045, 30, 10)), 'rubber')

      const dp = part(`${u.k}downpipe`, `${word} downpipe and catalyst`, 'turbo', [F ? -0.6 : -2.2, -1.2, 2.6], [0.08, 0.42], 'Spent gas leaves the turbine here and runs through a close-coupled catalytic converter that warms up quickly.', () => `${Math.round(25 + sim.heat * 640)} °C`)
      const s0 = V(u.x - 0.86, Y, Z), pc = curve([[s0.x, Y, Z], [s0.x - 0.22, Y - 0.02, Z + 0.01], [s0.x - 0.48, Y - 0.25, Z + 0.06], [s0.x - 0.62, Y - 0.75, Z + 0.06], [s0.x - 0.72, Y - 1.5, Z + 0.02], [s0.x - 0.95, Y - 2.15, Z - 0.1], [s0.x - 1.5, -1.15, Z - (F ? 0.2 : 0.32)], [F ? -4.4 : -4.4, -1.25, F ? 1.95 : 1.4]])
      const cat = (t) => 0.27 + 0.2 * Math.max(0, Math.min(1, (0.075 - Math.abs(t - (F ? 0.3 : 0.42)) + 0.03) / 0.03)) * 0.9
      add(dp, merge(tube(pc, cat, 110, 22), collar(pc, 0.004, 0.4, 0.09), collar(pc, 0.98, 0.36, 0.08)), 'tinted')
      paths[`${u.k}Exhaust`] = { runners, scroll: tv.c, pipe: pc }
      paths[`${u.k}Comp`] = cv
    }
    const hs = part('heatshield', 'Heat shield', 'turbo', [0, 2.6, 2.5], [0.04, 0.34], 'Embossed sheet keeps turbine heat away from the hoses and paintwork above it.')
    add(hs, merge(tube([[0.95, 2.95, 1.35], [0.4, 3.02, 1.38], [-0.6, 3.02, 1.38], [-1.5, 2.95, 1.35]], 0.02, 20, 6), Array.from({ length: 2 }, (_, k) => prismX([[1.12, 3.06], [1.5, 2.98], [1.78, 2.72], [1.75, 2.69], [1.48, 2.94], [1.12, 3.02]], k ? -2.45 : 0.28, k ? -0.28 : 2.45, { bevel: 0.008 }))), 'fins'); hs.pieces = 2
  }

  // ───────────────────────── Intake and cooling
  {
    const Y = 1.3, Z = 2.02
    const ab = part('airbox', 'Air filter box', 'intake', [2.6, 0.6, 0.6], [0, 0.26], 'Pleated filters behind the kidney grille feed both turbos.', () => `${Math.round(sim.torque * sim.rpm * 0.00022)} kg/h air`)
    add(ab, merge(prismX(rrect(1.9, 0.62, 0.12, 2.5, 1.02), 4.0, 5.1, { bevel: 0.05 }), prismX(rrect(1.98, 0.1, 0.04, 2.5, 1.36), 3.96, 5.14, { bevel: 0.02 }), prismX(rrect(1.86, 0.28, 0.1, 2.5, 1.52), 4.02, 5.08, { bevel: 0.06 }), line(6, 1.8, 3.2).map((z) => box(0.95, 0.04, 0.05, 4.55, 1.67, z, 0.015))), 'plastic')
    add(ab, merge(line(22, 1.68, 3.32).map((z) => box(0.03, 0.4, 0.03, 5.12, 1.02, z, 0.01)), box(0.03, 0.05, 1.7, 5.12, 1.24, 2.5), box(0.03, 0.05, 1.7, 5.12, 0.8, 2.5)), 'red'); ab.pieces = 3
    const ip = part('inlets', 'Turbo inlet pipes', 'intake', [1.7, 0.2, 1.7], [0.04, 0.32], 'Smooth, short ducts from the filter box to the centre of each compressor.', () => `Flow ${Math.round((sim.rpm / REDLINE) * (0.3 + 0.7 * Math.max(0, sim.boost) / 1.7) * 100)} %`)
    const p1 = curve([[4.05, 1.05, 2.05], [3.5, 1.1, 2.05], [2.9, 1.27, 2.02], [2.36, Y, Z]]), p2 = curve([[4.05, 1.05, 3.0], [3.3, 1.05, 3.05], [2.0, 1.05, 3.05], [0.9, 1.1, 2.98], [0.3, 1.24, 2.6], [0.12, Y, 2.15], [-0.22, Y, Z]])
    add(ip, merge([p1, p2].map((c) => tube(c, 0.29, 60, 22)), line(5, 0.3, 0.55).map((t) => collar(p2, t, 0.315, 0.05))), 'plastic')
    add(ip, merge([[p1, 0.08], [p1, 0.93], [p2, 0.03], [p2, 0.965]].map(([c, t]) => collar(c, t, 0.32, 0.07))), 'steel'); ip.pieces = 6
    const f0 = paths.frontComp.end, r0 = paths.rearComp.end
    const cp = part('chargepipe', 'Charge pipes', 'intake', [1.3, 2.2, 0.7], [0.05, 0.36], 'Hot, compressed air from both turbos merges and crosses over the front of the engine to the throttle.', () => `${Math.round(24 + Math.max(0, sim.boost) * 76)} °C`)
    const c1 = curve([[f0.x, f0.y, f0.z], [f0.x, f0.y + 0.35, f0.z], [2.25, 2.62, 2.45], [2.9, 3.05, 1.95], [3.4, 3.3, 1.1], [3.62, 3.36, 0], [3.58, 3.2, -1.1], [3.35, 2.98, -1.75], [2.95, 2.9, -2.0]]), c2 = curve([[r0.x, r0.y, r0.z], [r0.x, r0.y + 0.4, r0.z], [r0.x + 0.35, 2.55, r0.z + 0.04], [0.6, 2.72, 2.62], [1.7, 2.74, 2.58], [2.35, 2.72, 2.36]])
    add(cp, merge(tube(c1, (t) => 0.22 + 0.07 * Math.min(1, t * 3), 100, 22), tube(c2, 0.215, 70, 20)), 'machined')
    add(cp, merge([[c1, 0.035], [c1, 0.965], [c2, 0.04]].map(([c, t]) => collar(c, t, 0.31, 0.26)), collar(c1, 0.6, 0.325, 0.2)), 'rubber')
    add(cp, merge([[c1, 0.02], [c1, 0.05], [c1, 0.955], [c1, 0.978], [c2, 0.022], [c2, 0.058], [c1, 0.588], [c1, 0.612]].map(([c, t]) => collar(c, t, 0.33, 0.035))), 'steel')
    const tb = part('throttle', 'Throttle body', 'intake', [2.0, 0.9, -1.6], [0.12, 0.42], 'One electric throttle feeds all six cylinders. Valvetronic does most of the metering, so it usually stays wide open.', () => `${Math.round(sim.phase === 'running' ? 12 + sim.throttle * 88 : 0)} % open`)
    add(tb, merge(turn([[0.27, -0.2], [0.42, -0.2], [0.42, -0.12], [0.34, -0.08], [0.34, 0.1], [0.3, 0.2], [0.27, 0.2], [0.27, -0.2]], 'x', 2.72, 2.9, -2.0), box(0.3, 0.3, 0.26, 2.72, 3.3, -2.0, 0.05)), 'cast')
    const plate = new THREE.Group(); plate.position.set(2.72, 2.9, -2.0); tb.g.add(plate); add(tb, merge(cyl(0.262, 0.02, 'x'), cyl(0.025, 0.56, 'y')), 'gold', plate)
    tick.push(() => { plate.rotation.y = (sim.phase === 'running' ? 0.12 + sim.throttle * 0.88 : 0) * 1.45 })
    const im = part('manifold', 'Intake manifold', 'intake', [0, 0.3, -2.3], [0.18, 0.55], 'Six short runners fed from one plenum. The charge-air cooler sits inside, so boost has almost no distance to travel.', () => `${(1 + sim.boost).toFixed(2)} bar abs`)
    const ports = SIX.map((c) => curve([[cylX(c), 2.88, -1.72], [cylX(c), 2.86, -1.45], [cylX(c), 2.76, -1.25], [cylX(c), 2.74, -1.08]]))
    add(im, merge(prismX([...rrect(1.02, 1.2, 0.22, -2.1, 2.9)], -2.5, 2.5, { bevel: 0.06 }), ports.map((c) => tube(c, 0.225, 16, 18)), SIX.map((c) => prismX(rrect(0.07, 0.5, 0.03, -1.12, 2.74), cylX(c) - 0.36, cylX(c) + 0.36, { bevel: 0.012 })), line(17, -2.35, 2.35).map((x) => box(0.035, 1.02, 1.08, x, 2.9, -2.1, 0.015)), box(4.9, 0.05, 1.1, 0, 3.2, -2.1, 0.02)), 'plastic')
    bolts(im, SIX.flatMap((c) => [[cylX(c) - 0.29, 2.92, -1.16, 0, 0, -1], [cylX(c) + 0.29, 2.92, -1.16, 0, 0, -1]]))
    const ic = part('cooler', 'Charge-air cooler', 'intake', [0, 0.3, -3.75], [0.14, 0.52], 'Water-to-air heat exchanger. It pulls the heat of compression back out so each cylinder gets denser air.', () => `${Math.round(24 + Math.max(0, sim.boost) * 14)} °C out`)
    add(ic, merge(box(4.5, 0.06, 0.62, 0, 3.32, -2.32), box(4.5, 0.06, 0.62, 0, 2.5, -2.32), box(0.12, 0.88, 0.66, 2.24, 2.91, -2.32), box(0.12, 0.88, 0.66, -2.24, 2.91, -2.32), line(6, 2.6, 3.22).map((y) => box(4.4, 0.05, 0.5, 0, y, -2.32, 0.02))), 'machined')
    add(ic, merge(line(58, -2.12, 2.12).map((x) => at(new THREE.PlaneGeometry(0.46, 0.78), x, 2.91, -2.32, 0, Math.PI / 2))), 'fins')
    add(ic, merge(prismX(rrect(0.05, 0.98, 0.02, -2.66, 2.91), -2.36, 2.36, { bevel: 0.01 }), [2.0, 1.55].map((x) => cyl(0.11, 0.36, 'z', x, 3.12, -2.82))), 'cast'); ic.pieces = 3
    const ch = part('coolanthoses', 'Coolant hoses', 'intake', [1.2, -0.5, -2.6], [0.1, 0.4], 'A separate low-temperature circuit serves the charge-air cooler and turbos.', () => `${Math.round(24 + sim.heat * 66)} °C`)
    const h1 = curve([[2.0, 3.12, -2.95], [2.05, 3.05, -3.2], [2.7, 2.5, -3.1], [3.3, 1.6, -2.6], [3.7, 0.9, -2.1]]), h2 = curve([[1.55, 3.12, -2.95], [1.6, 2.95, -3.25], [2.3, 2.1, -3.15], [3.2, 1.1, -2.7], [3.7, 0.5, -2.1]]), h3 = curve([[3.02, 1.95, 0.55], [3.45, 2.2, 0.7], [4.0, 2.15, 0.5], [4.4, 1.7, 0.1], [4.6, 1.2, -0.2]])
    add(ch, merge([h1, h2].map((c) => tube(c, 0.105, 50, 14)), tube(h3, 0.17, 50, 16)), 'rubber'); add(ch, merge([[h1, 0.03], [h1, 0.97], [h2, 0.03], [h2, 0.97]].map(([c, t]) => collar(c, t, 0.125, 0.05)), [[h3, 0.04], [h3, 0.95]].map(([c, t]) => collar(c, t, 0.195, 0.06))), 'steel'); ch.pieces = 9
    Object.assign(paths, { p1, p2, c1, c2, ports })
  }

  // ───────────────────────── Fuel and ignition
  {
    const coil = part('coils', 'Ignition coils', 'fuel', [0, 4.95, 0.25], [0.18, 0.5], 'One coil per cylinder, plugged straight onto its spark plug. Each fires once every two crank turns.', () => (sim.phase === 'running' ? `${Math.round(sim.rpm / 2)} sparks/min` : 'No spark'))
    many(coil, merge(box(0.34, 0.22, 0.4, 0, 0.12, 0.05, 0.05), box(0.2, 0.14, 0.2, 0, 0.13, 0.33, 0.04)), 'gloss', SIX.map((c) => ({ p: [cylX(c), 3.8, 0.04] })))
    many(coil, merge(cyl(0.11, 0.95, 'y', 0, -0.42)), 'rubber', SIX.map((c) => ({ p: [cylX(c), 3.8, 0] }))); coil.pieces = 6
    const plug = part('plugs', 'Spark plugs', 'fuel', [0, 3.75, 0], [0.42, 0.72], 'Fire a few degrees before the piston reaches the top, giving the flame time to build.', () => { const c = SIX.find((i) => cycle(i) < 60 || cycle(i) > 700); return c != null && sim.phase === 'running' ? `Spark cyl ${c + 1}` : 'Waiting' })
    many(plug, merge(turn([[0, 0.62], [0.035, 0.62], [0.035, 0.52], [0.055, 0.5], [0.055, 0.24], [0, 0.24]], 'y')), 'ceramic', SIX.map((c) => ({ p: [cylX(c), 2.28, 0] })))
    many(plug, merge(cyl(0.1, 0.12, 'y', 0, 0.22, 0, 0.1, 6), cyl(0.055, 0.2, 'y', 0, 0.08), cyl(0.012, 0.06, 'y', 0, -0.03), box(0.02, 0.015, 0.06, 0, -0.065, 0.02, 0.004)), 'steel', SIX.map((c) => ({ p: [cylX(c), 2.28, 0] }))); plug.pieces = 6
    const inj = part('injectors', 'Fuel injectors', 'fuel', [0, 4.75, -0.75], [0.22, 0.54], 'Spray petrol straight into the chamber at up to 350 bar, in several tiny pulses per stroke.', () => (sim.phase === 'running' ? `${(0.6 + sim.load * 4.2).toFixed(1)} ms pulse` : 'Closed'))
    const ix = (c) => cylX(c) + 0.3
    many(inj, merge(turn([[0, -1.15], [0.03, -1.15], [0.035, -0.7], [0.07, -0.65], [0.07, -0.2], [0.09, -0.15], [0.09, 0.1], [0.05, 0.14], [0.05, 0.24], [0, 0.24]], 'y')), 'steel', SIX.map((c) => ({ p: [ix(c), 3.78, -0.12] })))
    many(inj, merge(box(0.13, 0.16, 0.18, 0, 0, 0.1, 0.03)), 'plastic', SIX.map((c) => ({ p: [ix(c), 3.8, -0.12] }))); inj.pieces = 6
    const rail = part('rail', 'High-pressure fuel rail', 'fuel', [0, 4.95, -1.6], [0.16, 0.48], 'Forged steel tube that stores fuel at injection pressure, with one hard line to each injector.', () => (sim.rpm > 100 ? `${Math.round(100 + 250 * sim.load)} bar` : '0 bar'))
    add(rail, merge(cyl(0.085, 4.9, 'x', 0.2, 4.08, -0.6), SIX.map((c) => [cyl(0.115, 0.14, 'x', ix(c), 4.08, -0.6), tube([[ix(c), 4.1, -0.52], [ix(c), 4.24, -0.36], [ix(c), 4.2, -0.16], [ix(c), 4.02, -0.12]], 0.028, 18, 8)]), cyl(0.07, 0.2, 'x', 2.7, 4.08, -0.6, 0.07, 6)), 'steel'); rail.pieces = 7
    const hp = part('hpfp', 'High-pressure fuel pumps', 'fuel', [-0.7, 4.8, 1.3], [0.2, 0.52], 'Two pumps where the ordinary B58 has one. Cam lobes drive them to feed full-load fuel flow.', () => (sim.rpm > 100 ? `${Math.round(100 + 250 * sim.load)} bar` : 'Idle'))
    many(hp, merge(turn([[0, 0], [0.26, 0], [0.26, 0.07], [0.19, 0.1], [0.19, 0.34], [0.15, 0.4], [0, 0.4]], 'y'), cyl(0.05, 0.3, 'x', 0.24, 0.24), cyl(0.06, 0.24, 'z', 0, 0.22, 0.24)), 'machined', [-1.55, -2.25].map((x) => ({ p: [x, 3.88, 0.56] })))
    many(hp, merge(box(0.2, 0.14, 0.16, 0, 0.47, 0, 0.03)), 'plastic', [-1.55, -2.25].map((x) => ({ p: [x, 3.88, 0.56] })))
    add(hp, merge(tube([[-1.3, 4.12, 0.56], [-1.05, 4.16, 0.45], [-1.0, 4.2, -0.2], [-1.15, 4.12, -0.55]], 0.03, 30, 8), tube([[-2.0, 4.12, 0.56], [-1.85, 4.22, 0.4], [-1.85, 4.24, -0.3], [-1.9, 4.12, -0.55]], 0.03, 30, 8)), 'steel'); hp.pieces = 4
    const hr = part('harness', 'Engine harness', 'fuel', [0, 5.0, 1.3], [0.12, 0.44], 'Carries sensor signals, spark triggers and injector pulses to the engine computer.', () => (sim.phase === 'off' ? 'Asleep' : 'Live'))
    add(hr, merge(tube([[2.6, 4.0, 0.42], [1.5, 4.03, 0.46], [0, 4.03, 0.46], [-1.2, 4.03, 0.44], [-2.7, 4.0, 0.2], [-3.0, 3.6, -0.4], [-3.0, 2.8, -1.3]], 0.05, 80, 10)), 'rubber')

    // Top cover, carrying the only lettering on the engine.
    const tc = part('topcover', 'Engine cover', 'head', [0, 5.6, 0], [0, 0.32], 'The first thing you see under the bonnet. It hides the coils and rail, and quietens the injectors.')
    add(tc, merge(prismX([[0.98, 4.22], [0.98, 4.3], [0.72, 4.46], [-0.72, 4.46], [-0.98, 4.3], [-0.98, 4.22]], -2.05, 2.45, { bevel: 0.05 }), [0.5, -0.5].map((z) => line(9, -1.75, 0.1).map((x) => at(box(0.3, 0.05, 0.42, 0, 0, 0, 0.02), x, 4.47, z, 0, 0.5, 0)))), 'crinkle')
    ;['skyM', 'blueM', 'red'].forEach((m, i) => add(tc, merge(at(box(0.09, 0.03, 1.3, 0, 0, 0, 0.01), 0.52 + i * 0.13, 4.465, 0, 0, 0.32, 0)), m))
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8
    const paintText = () => { const g = cv.getContext('2d'); g.clearRect(0, 0, 512, 256); g.fillStyle = '#d9dcdf'; g.textAlign = 'center'; g.font = '800 150px Archivo, Arial, sans-serif'; g.fillText('S58', 256, 140, 470); g.font = '600 46px Archivo, Arial, sans-serif'; g.fillText('TwinTurbo 3.0', 256, 212, 470); tx.needsUpdate = true }
    paintText(); document.fonts?.ready.then(paintText)
    const txt = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshStandardMaterial({ map: tx, transparent: true, metalness: 0.6, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }))
    txt.rotation.set(-Math.PI / 2, 0, Math.PI / 2); txt.position.set(1.62, 4.468, 0); txt.userData = { part: tc, base: txt.material, decal: true }; tc.g.add(txt); tc.meshes.push(txt); tc.pieces = 1
  }

  // ───────────────────────── Front accessories
  {
    const X1 = 3.32, wheels = [[0, 0, 0.7], [-1.45, 1.55, 0.24], [0.62, 1.42, 0.36], [-1.42, -0.12, 0.33]]
    const fc = part('frontcover', 'Front cover', 'aux', [0.8, 0, 0], [0.42, 0.7], 'Closes the front of the crankcase and holds the crankshaft seal.')
    add(fc, merge(prismX(rrect(1.96, 2.6, 0.22, 0, 0.82), 2.86, 2.98, { bevel: 0.03 }), turn([[0.24, 0], [0.42, 0], [0.38, 0.1], [0.24, 0.1], [0.24, 0]], 'x', 2.98), line(4, 0.7, 1.8).map((y) => box(0.05, 0.05, 1.5, 3.0, y, 0, 0.02))), 'cast')
    bolts(fc, rrect(1.8, 2.44, 0.15, 0, 0.82, 1).concat([[0.9, 0.8], [-0.9, 0.8]]).map(([z, y]) => [2.98, y, z, 1, 0, 0]))
    const pulley = (p, z, y, r, ratio, m = 'dark') => {
      const g = new THREE.Group(); g.position.set(X1, y, z); p.g.add(g); spinX.push([g, ratio])
      add(p, merge(turn([[0, 0.06], [0.08, 0.06], [0.1, 0.02], [r - 0.07, 0.0], [r - 0.05, 0.09], [r, 0.09], ...line(7, 0.07, -0.07).map((x, i) => [i % 2 ? r : r - 0.03, x]), [r, -0.09], [0, -0.09]], 'x')), m, g)
      many(p, merge(cyl(0.05, 0.02, 'y')), 'gloss', Array.from({ length: 5 }, (_, i) => ({ p: [0.02, Math.cos(i * 72 * DEG) * r * 0.55, Math.sin(i * 72 * DEG) * r * 0.55], d: [1, 0, 0], s: r * 2.2 })), g)
    }
    const alt = part('alternator', 'Alternator', 'aux', [1.3, 0.3, -1.9], [0.32, 0.6], 'Makes electricity for the injectors, coils, wastegates and everything else in the car.', () => `${(sim.phase === 'running' ? 14.1 : sim.phase === 'cranking' ? 10.4 : 12.6).toFixed(1)} V`)
    add(alt, merge(turn([[0, -0.72], [0.34, -0.72], [0.4, -0.66], [0.42, -0.4], [0.42, 0.0], [0.36, 0.1], [0.1, 0.14], [0, 0.14]], 'x', 3.05, 1.55, -1.45), Array.from({ length: 16 }, (_, i) => box(0.5, 0.05, 0.03, 2.78, 1.55 + Math.cos(i * 22.5 * DEG) * 0.42, -1.45 + Math.sin(i * 22.5 * DEG) * 0.42, 0.01)), box(0.16, 0.2, 0.5, 2.82, 1.3, -1.1)), 'cast'); pulley(alt, -1.45, 1.55, 0.24, 2.9); alt.pieces = 2
    const ac = part('compressor', 'A/C compressor', 'aux', [1.3, -0.5, -1.9], [0.32, 0.6], 'Pumps refrigerant for the cabin. Its clutch opens when it is not needed.')
    add(ac, merge(turn([[0, -0.85], [0.28, -0.85], [0.33, -0.78], [0.34, -0.1], [0.3, 0.05], [0, 0.05]], 'x', 3.12, -0.12, -1.42), box(0.5, 0.22, 0.2, 2.7, 0.18, -1.42, 0.05), box(0.3, 0.3, 0.4, 2.65, -0.12, -1.12)), 'castDark'); pulley(ac, -1.42, -0.12, 0.33, 2.1, 'gloss'); ac.pieces = 2
    const wp = part('waterpump', 'Water pump', 'aux', [1.5, 0.5, 0.5], [0.32, 0.6], 'Belt-driven pump that pushes coolant around the block and head.', () => `${Math.round(sim.rpm * 0.055)} l/min`)
    add(wp, merge(turn([[0, -0.3], [0.4, -0.3], [0.42, -0.1], [0.2, 0], [0.14, 0.1], [0, 0.1]], 'x', 3.18, 1.42, 0.62), bar(V(2.98, 1.7, 0.58), V(3.04, 2.02, 0.55), 0.16, 20)), 'cast'); pulley(wp, 0.62, 1.42, 0.36, 1.94, 'steel'); wp.pieces = 2
    const bp = part('belt', 'Accessory belt', 'aux', [2.35, 0.25, 0], [0.3, 0.58], 'One ribbed belt turns the alternator, water pump and air-conditioning compressor.', () => `${((sim.rpm / 60) * Math.PI * 0.14).toFixed(1)} m/s`)
    const path = wrap(wheels.map(([z, y, r]) => [z, y, r + 0.005]), 260).pts
    add(bp, merge(prismX(swell(path, 0.04), X1 - 0.09, X1 + 0.09, { bevel: 0, holes: [path] })), 'belt')
    const tn = part('tensioner', 'Belt tensioner', 'aux', [1.6, -0.2, 1.0], [0.32, 0.6], 'A spring-loaded arm keeps the belt tight as loads come and go.')
    add(tn, merge(turn([[0, -0.2], [0.17, -0.2], [0.17, 0.02], [0, 0.04]], 'x', 3.2, 0.35, 0.92), bar(V(3.2, 0.35, 0.92), V(3.2, 0.62, 0.66), 0.07, 14)), 'cast'); pulley(tn, 0.62, 0.68, 0.17, 4.1, 'plastic'); tn.pieces = 2
  }

  kit.settle()
  const LIFTED = { topcover: [0.4, 4.46, 0.6], block: [1.2, 1.4, 1.02], manifold: [-0.9, 3.45, -2.1], camcover: [-2.4, 3.88, 0.7], pan: [1.4, -1.2, 0.9], chargepipe: [3.62, 3.6, 0.4], head: [2.7, 2.7, 1.0], airbox: [4.6, 1.6, 3.0], timingcover: [-3.2, 2.2, 0.6], crank: [2.3, 0, 0.6], cooler: [0.6, 3.0, -2.6] }
  for (const [id, a] of Object.entries(LIFTED)) parts.find((p) => p.id === id).anchor.set(...a)
  return kit.done(paths)
}
