import * as THREE from 'three'
import { V, at, merge, box, cyl, turn, bar, tube, curve, collar, rrect, prismX, prismY, volutePath, wrap, swell, impeller, spring } from './geo.js'
import { sim, cycle, pinY, lift, flame, LOBE, REDLINE, MAX_BOOST, strokeOf } from '../sim.js'
import { makeKit } from './kit.js'
import { inlineAir, boxerAir } from './air.js'

const DEG = Math.PI / 180, NITROUS = new THREE.Color('#5aa8ff') // the flame burns blue-white on nitrous
const sin = (d) => Math.sin(d * DEG), cos = (d) => Math.cos(d * DEG)

/** Notes that only make sense for one engine; everything else uses the general text. */
const NOTES = {
  gt3: {
    block: 'Two cylinder banks lying flat, facing each other. The low engine keeps the weight near the road. Bore walls are plasma-coated.',
    crank: 'Six throws, one per cylinder. Opposite pistons always move in opposite directions, so a boxer balances itself.',
    valves: 'Rigid rocker arms work these, with no hydraulic play adjusters, as on the racing engine. That is what makes 9,000 rpm safe.',
    pan: 'Dry sump: the oil lives in a separate tank, so hard cornering cannot starve the engine. Seven pump stages suck the case dry.',
    throttle: 'One throttle per cylinder, right next to the valves. Nothing is left to fill, so the engine answers at once.',
    plenum: 'Feeds six individual throttles from above the flat engine.',
  },
  f488: {
    block: 'A 90-degree aluminium V8, cast around eight bores and fed by a dry sump.',
    crank: 'Flat-plane: all four throws lie in one plane, 180 degrees apart. The banks fire alternately, which gives the hard, high Ferrari note.',
    valves: 'Four per cylinder. Overlap is kept short so boost is not blown straight out of the exhaust.',
    pan: 'Dry sump: a separate tank and scavenge pumps let the engine sit very low in the car.',
    throttle: 'Two electric throttles, one for each bank.',
    plenum: 'Twin plenums, one per bank, painted like the car.',
  },
  huracan: {
    block: 'A 90-degree aluminium V10. The same engine sits behind the driver in the GT3 race car.',
    crank: 'Five throws, each shared by two rods. On a 90-degree V that makes the gaps between firings 90 and 54 degrees, not an even 72.',
    valves: 'Four per cylinder, forty in all. The intake valves are titanium to keep them light at high revs.',
    pan: 'Dry sump: oil is pumped to a separate tank, so the engine can be mounted lower.',
    throttle: 'Two electric throttles, one at each side of the plenum.',
    plenum: 'One wide plenum sits in the V and feeds ten runners.',
  },
}

const PLAIN = {
  block: 'The core of the engine. It holds the cylinders, the crankshaft and the oil and water channels.', crank: 'Turns the push of the pistons into rotation.',
  valves: 'Let fresh air in.', pan: 'Holds the engine oil and the pickup for the pump.', throttle: 'A single throttle, opened by your right foot.', plenum: 'A calm reservoir of air that feeds every cylinder evenly.',
}
Object.assign(NOTES, {
  r34: { ...PLAIN, block: 'Cast iron, and famously over-built. Tuners have run several times the factory power through the standard block.', crank: 'Six throws, 120 degrees apart. Paired pistons cancel each other out, so the engine is smooth at any speed.', throttle: 'Six throttles, one per cylinder, right at the head. Rare on a turbo engine, and the reason it answers so sharply.', plenum: 'Collects boost from both turbos and hands it to the six throttles.' },
  supra: { ...PLAIN, block: 'A closed-deck cast-iron block, one of the strongest ever put in a road car.', crank: 'Forged, on seven main bearings. The reason this engine survives huge boost.' },
  mustang: { ...PLAIN, block: 'An all-aluminium 90-degree V8.', crank: 'Cross-plane: seen from the end, the four throws form a cross. It is smooth and heavy, and it makes the exhaust pulses bunch up.', plenum: 'Sits in the V and feeds eight short runners.', throttle: 'Electronic throttles feeding the plenum.' },
  wrx: { ...PLAIN, block: 'Two pairs of cylinders lying flat, facing each other, so the engine sits low in the car.', crank: 'Four throws. Opposite pistons punch outwards together, like a boxer touching gloves.', plenum: 'Sits on top of the boxer and reaches out to both sides.' },
  rs3: { ...PLAIN, block: 'Aluminium, with five cylinders in a row.', crank: 'Five throws, 144 degrees apart. An odd number never quite balances, which is part of the sound.' },
  s2000: { ...PLAIN, block: 'Aluminium, with fibre-reinforced bore walls to survive 9,000 rpm.', crank: 'Forged, with the outer and inner pairs of pistons moving in opposite directions.', valves: 'VTEC lifts these further above about 5,900 rpm. Watch the stroke change.', throttle: 'One throttle, right in front of the plenum.' },
})

/** A flat or V engine, laid out entirely from the car's own numbers. */
export function buildVee(car) {
  const kit = makeKit(), { parts, tick, mat, part, add, many, place, bolts, bolt, line, dummy, spinX, camSpin, shafts } = kit
  const note = NOTES[car.id], flat = car.banks[0] === 90, turbo = car.turbo
  const inline = car.banks.length === 1, dry = ['gt3', 'f488', 'huracan'].includes(car.id)
  const { n, pitch: P, bore: B, throw: T, rod: R } = car, D = R + T + 0.36, HW = Math.max(0.8, B + 0.36), Y0 = D + 0.04
  const S = car.split ? P / 2 : P, throws = car.split ? n * 2 : n, dx = inline ? 0 : car.split ? P / 2 : 0.21
  const xAt = (b, i) => ((n - 1) / 2 - i) * P + (b ? -dx / 2 : dx / 2)
  const L = ((n - 1) * P + dx) / 2 + B + 0.24 // half length of the block
  const E = car.chainEnd, XC = E * (L + 0.13), XA = L + (E > 0 ? 0.78 : 0.5) // timing chain and accessory belt planes
  const members = car.members ?? car.banks.map((_, b) => Array.from({ length: n }, (_, i) => b * n + i + 1))
  const cyls = members.flatMap((list, b) => list.map((no, i) => ({ c: no - 1, b, i, x: xAt(b, i), f: car.fireAt[no - 1] })))
  const banks = car.banks.map((phi, b) => ({ b, phi, s: Math.sign(phi) || 1, list: cyls.filter((q) => q.b === b), label: inline ? '' : `Bank ${b + 1}` }))
  const nm = (k, name) => (inline ? name[0].toUpperCase() + name.slice(1) : `${k.label} ${name}`), nums = (k) => (car.members ? k.list.map((q) => q.c + 1).join(' and ') : `${k.list[0].c + 1} to ${k.list[n - 1].c + 1}`)
  const W = (phi, x, y, z) => V(x, y * cos(phi) - z * sin(phi), y * sin(phi) + z * cos(phi)) // bank space to engine space
  const inBank = (p, k) => { const g = new THREE.Group(); g.rotation.x = k.phi * DEG; p.g.add(g); return g }
  const axis = (k, d, extra = [0, 0, 0]) => { const v = W(k.phi, 0, d, 0); return [v.x + extra[0], v.y + extra[1], v.z + extra[2]] }
  const tag = (p, layer, label, lid) => Object.assign(p, { layer, label, lid })
  const oil = () => (sim.rpm > 200 ? `${(1.4 + (sim.rpm / REDLINE) * 4.4).toFixed(1)} bar` : 'Drained back')
  const temp = (a, b) => () => `${Math.round(a + sim.heat * b)} °C`

  // ── Block, bedplate, dry sump
  {
    const p = tag(part('block', 'Cylinder block', 'block', [0, 0, 0], [0, 1], note.block, () => (sim.phase === 'running' ? 'Running' : 'Cold')), 7, 0)
    const hole = R - T - 0.27, arch = line(17, 180, 0).map((a) => [cos(a) * hole, sin(a) * hole])
    const upper = inline ? [[-1.0, 0], ...arch, [1.0, 0], [1.0, 0.4], [0.66, 0.98], [-0.66, 0.98], [-1.0, 0.4]] : flat ? [[-1.0, 0], ...arch, [1.0, 0], [1.0, 0.72], [0.72, 0.95], [-0.72, 0.95], [-1.0, 0.72]] : [[-1.08, 0], ...arch, [1.08, 0], [1.08, 0.36], [0.4, 1.12], [-0.4, 1.12], [-1.08, 0.36]]
    const lower = [[-1.0, 0], ...arch.map(([z, y]) => [z, -y]), [1.0, 0], [0.98, -0.62], [0.78, -0.86], [-0.78, -0.86], [-0.98, -0.62]].reverse()
    add(p, merge(prismX(upper, -L, L)), 'cast')
    const bed = tag(part('bedplate', 'Bedplate', 'block', [0, -1.7, 0], [0.6, 0.9], 'The lower half of the crankcase. It ties all the main bearings together in one stiff frame.', () => `${Math.round(sim.load * 100)} % load`), 7)
    add(bed, merge(prismX(lower, -L, L), line(n + 2, -L + 0.2, L - 0.2).flatMap((x) => [box(0.07, 0.6, 0.1, x, -0.34, 1.02, 0.02), box(0.07, 0.6, 0.1, x, -0.34, -1.02, 0.02)]), box(L * 2, 0.08, 2.26, 0, -0.04, 0, 0.02)), 'castDark')
    bolts(bed, line(n * 2, -L + 0.15, L - 0.15).flatMap((x) => [[x, -0.09, 1.08, 0, -1, 0], [x, -0.09, -1.08, 0, -1, 0]]))
    const lin = tag(part('liners', 'Cylinder bores', 'block', [0, 0, 0], [0, 1], `${cyls.length} bores, ${(B * 200).toFixed(1)} mm across with a ${(T * 200).toFixed(1)} mm stroke.`, () => `${(B * 200).toFixed(1)} × ${(T * 200).toFixed(1)} mm`), 7)
    for (const k of banks) {
      const g = inBank(p, k), bot = flat ? 0.8 : inline ? 0.78 : 0.86, w = (B + 0.15) * 2, xs = k.list.map((q) => q.x), mid = (xs[0] + xs[n - 1]) / 2, len = (n - 1) * P + w
      const shift = (pts) => pts.map(([x, z]) => [x + mid, z]), holes = xs.map((x) => [x, 0, B + 0.03])
      add(p, merge(prismY(shift(rrect(len, w, 0.14)), bot, D - 0.05, { bevel: 0.02, holes }), line(n * 2 + 1, mid - len / 2 + 0.12, mid + len / 2 - 0.12).map((x) => [box(0.06, D - bot - 0.25, 0.1, x, (D + bot) / 2, k.s * (w / 2 + 0.02), 0.02), box(0.06, D - bot - 0.25, 0.1, x, (D + bot) / 2, -k.s * (w / 2 + 0.02), 0.02)]), box(len, 0.09, w + 0.16, mid, D - 0.14, 0, 0.02)), 'cast', g)
      add(p, merge(prismY(shift(rrect(len, w + 0.1, 0.14)), D - 0.05, D, { bevel: 0, holes })), 'machined', g)
      add(lin, merge(xs.map((x) => turn([[B, bot], [B, D - 0.002], [B + 0.032, D - 0.002], [B + 0.032, bot], [B, bot]], 'y', x))), 'steel', inBank(lin, k))
      const gk = tag(part(`gasket${k.b + 1}`, nm(k, 'head gasket'), 'head', axis(k, 1.2), [0.5, 0.8], 'Layered steel between block and head, sealing combustion, oil and coolant.'), 6)
      add(gk, merge(prismY(shift(rrect(len, w + 0.06, 0.12)), D, D + 0.04, { bevel: 0, holes: xs.map((x) => [x, 0, B + 0.015]) })), 'copper', inBank(gk, k))
    }
    p.pieces = 1; lin.pieces = cyls.length
    if (dry) {
    const pan = tag(part('pan', 'Dry sump pan', 'block', [0, -2.6, 0], [0.5, 0.85], note.pan, oil), 7, 0)
    add(pan, merge(prismX([[1.0, -0.86], [0.9, -1.16], [-0.9, -1.16], [-1.0, -0.86]], -L, L, { bevel: 0.05 }), box(L * 2 + 0.06, 0.08, 2.2, 0, -0.88, 0, 0.02), line(n * 3, -L + 0.2, L - 0.2).map((x) => box(0.04, 0.09, 1.7, x, -1.18, 0, 0.015))), 'castDark')
    bolts(pan, line(8, -L + 0.15, L - 0.15).flatMap((x) => [[x, -0.93, 1.05, 0, -1, 0], [x, -0.93, -1.05, 0, -1, 0]]))
    const sc = tag(part('scavenge', 'Scavenge pumps', 'block', [0, -1.6, -1.6], [0.4, 0.7], 'Stacked pump stages pull oil and air out of the crankcase and send it back to the tank.', () => (sim.rpm > 200 ? 'Pumping' : 'Idle')), 3)
    add(sc, merge(cyl(0.2, 1.5, 'x', 0.1, -1.0, -1.28), line(5, -0.55, 0.75).map((x) => cyl(0.235, 0.07, 'x', x, -1.0, -1.28)), line(4, -0.4, 0.6).map((x) => cyl(0.07, 0.3, 'z', x, -1.0, -1.05))), 'cast')
    const tx = -L - 1.05, tz = flat ? -1.5 : -1.95, tk = tag(part('oiltank', 'Oil tank', 'block', [-1.6, 0.4, -1.2], [0.06, 0.36], 'Holds the engine oil outside the crankcase and lets the air bubble out before it goes round again.', temp(24, 88)), 0)
    add(tk, merge(turn([[0, -0.8], [0.36, -0.8], [0.44, -0.7], [0.44, 0.78], [0.34, 0.92], [0.13, 0.96], [0.13, 1.08], [0, 1.08]], 'y', tx, 0.6, tz), cyl(0.18, 0.1, 'y', tx, 1.7, tz)), 'plastic')
    add(tk, merge(tube([[tx + 0.1, -0.2, tz], [tx + 0.25, -0.75, tz + 0.05], [tx + 0.8, -1.02, tz * 0.8], [-0.75, -1.0, -1.28]], 0.075, 40, 12)), 'rubber'); add(tk, merge(turn([[0.43, -0.3], [0.46, -0.3], [0.46, -0.2], [0.43, -0.2], [0.43, -0.3]], 'y', tx, 0.6, tz), turn([[0.43, 0.4], [0.46, 0.4], [0.46, 0.5], [0.43, 0.5], [0.43, 0.4]], 'y', tx, 0.6, tz)), 'steel')
    } else {
      const pan = tag(part('pan', 'Oil pan', 'block', [0, -2.6, 0], [0.5, 0.85], note.pan, oil), 7, 0), deep = [[1.0, -0.86], [0.9, -1.2], [0.72, -1.72], [-0.72, -1.72], [-0.9, -1.2], [-1.0, -0.86]]
      add(pan, merge(prismX([[1.0, -0.86], [0.9, -1.16], [-0.9, -1.16], [-1.0, -0.86]], -L, L * 0.2, { bevel: 0.05 }), prismX(deep, flat ? -L * 0.5 : L * 0.05, flat ? L * 0.6 : L - 0.1, { bevel: 0.08 }), box(L * 2 + 0.06, 0.08, 2.2, 0, -0.88, 0, 0.02), line(6, L * 0.2, L - 0.3).map((x) => box(0.04, 0.09, 1.3, flat ? x - L * 0.6 : x, -1.74, 0, 0.015))), 'castDark')
      bolts(pan, line(8, -L + 0.15, L - 0.15).flatMap((x) => [[x, -0.93, 1.05, 0, -1, 0], [x, -0.93, -1.05, 0, -1, 0]]))
    }
    const st = tag(part('starter', 'Starter motor', 'block', [-0.6, -0.4, 1.8], [0.4, 0.68], 'Throws a pinion into the flywheel ring gear and spins the engine until it fires.', () => (sim.phase === 'cranking' ? 'Cranking' : 'Disengaged')), 3)
    add(st, merge(turn([[0, -0.5], [0.24, -0.5], [0.26, -0.45], [0.26, 0.4], [0, 0.42]], 'x', -L + 0.42, -0.35, 1.3), cyl(0.12, 0.6, 'x', -L + 0.45, -0.68, 1.34)), 'dark'); add(st, merge(turn([[0, -0.3], [0.2, -0.3], [0.3, 0.05], [0.3, 0.16], [0, 0.16]], 'x', -L - 0.12, -0.35, 1.3)), 'cast')
    const mt = tag(part('mounts', 'Engine mounts', 'block', [0, -0.8, 0], [0.45, 0.72], 'Hydraulic mounts that are soft for vibration but hold firm when the engine twists.'), 3)
    for (const s of [1, -1]) { add(mt, merge(box(0.6, 0.12, 0.8, 0.3, -0.72, s * 1.3), box(0.6, 0.5, 0.08, 0.3, -0.5, s * 1.04)), 'castDark'); add(mt, merge(turn([[0, 0], [0.26, 0], [0.3, -0.1], [0.3, -0.32], [0.22, -0.4], [0, -0.4]], 'y', 0.3, -0.78, s * 1.52)), 'rubber') }
  }

  // ── Crank, rods, pistons, combustion
  {
    const p = tag(part('crank', 'Crankshaft', 'crank', [0, 0, 0], [0.7, 1], note.crank, () => `${Math.round(sim.rpm)} rpm`), null, 0.9)
    const spin = new THREE.Group(); p.g.add(spin); spinX.push([spin, 1])
    const pinLen = car.split ? 0.25 : inline ? 0.32 : 0.46, webT = car.split ? 0.075 : 0.13, main = S - pinLen - 2 * webT, webs = [], bright = [], cw = R - T - 0.32
    const seats = car.split || inline ? cyls.map((q) => ({ x: q.x, a: car.banks[q.b] + q.f })) : banks[0].list.map((q) => ({ x: q.x - dx / 2, a: car.banks[0] + q.f }))
    for (const { x, a } of seats) {
      bright.push(cyl(0.235, pinLen, 'x', x, cos(a) * T, sin(a) * T))
      const web = [...line(9, -90, 90).map((d) => [sin(d) * 0.29, T + cos(d) * 0.27]), [0.36, 0.02], ...line(11, 108, 252).map((d) => [sin(d) * cw, cos(d) * cw]), [-0.36, 0.02]]
      for (const s of [-1, 1]) webs.push(prismX(web, -webT / 2, webT / 2, { bevel: 0.02 }).rotateX(a * DEG).translate(x + s * (pinLen + webT) / 2, 0, 0))
    }
    for (let i = 0; i <= throws; i++) bright.push(cyl(0.27, main + 0.02, 'x', ((throws - 1) / 2 - i + 0.5) * S))
    bright.push(cyl(0.24, 0.5, 'x', L + 0.05), cyl(0.3, 0.5, 'x', -L - 0.05), cyl(0.18, XA - L, 'x', (XA + L) / 2 + 0.1))
    add(p, merge(webs), 'forged', spin); add(p, merge(bright), 'machined', spin); p.pieces = 1

    const rods = tag(part('rods', 'Connecting rods', 'crank', [0, 0, 0], [0.7, 1], car.split || inline ? 'Forged rods, each on its own crank throw.' : 'Forged rods. The two in a facing pair sit side by side on one crankpin.', () => `${((4 * T * sim.rpm) / 600).toFixed(1)} m/s piston`), null, 0.9)
    const w = car.split ? 0.1 : inline ? 0.13 : 0.095
    const rodG = merge(prismX([[0.1, 0.24], [0.075, R - 0.14], [-0.075, R - 0.14], [-0.1, 0.24]], -0.03, 0.03, { bevel: 0.01 }), [1, -1].map((s) => prismX([[0.08, 0.22], [0.055, R - 0.13], [0.095, R - 0.13], [0.13, 0.22]].map(([z, y]) => [z * s, y]), -0.07, 0.07, { bevel: 0.01 })), turn([[0.24, -w], [0.33, -w], [0.33, w], [0.24, w], [0.24, -w]], 'x'), turn([[0.105, -0.1], [0.165, -0.1], [0.165, 0.1], [0.105, 0.1], [0.105, -0.1]], 'x', 0, R), box(w * 1.7, 0.4, 0.1, 0, -0.02, 0.3), box(w * 1.7, 0.4, 0.1, 0, -0.02, -0.3))
    const pis = tag(part('pistons', 'Pistons', 'crank', [0, 0, 0], [0.7, 1], `Light alloy, with a ${car.cr}:1 compression ratio.`, () => `Cyl 1 ${strokeOf(cycle(0)).toLowerCase()}`), null, 0.9)
    const r = B - 0.008, k0 = r - 0.027
    const pg = merge(turn([[0, 0.3], [r - 0.14, 0.3], [r - 0.08, 0.33], [r - 0.007, 0.33], [r, 0.31], [r, 0.27], [k0, 0.268], [k0, 0.235], [r, 0.233], [r, 0.19], [k0, 0.188], [k0, 0.155], [r, 0.153], [r, 0.11], [k0, 0.108], [k0, 0.06], [r, 0.058], [r, 0], [r - 0.05, 0], [r - 0.06, 0.18], [0, 0.2]], 'y'), [1, -1].map((s) => prismX([[r - 0.07, 0.02], [r - 0.05, -0.26], [r - 0.004, -0.26], [r - 0.004, 0.02]].map(([z, y]) => [z * s, y]), -0.18, 0.18, { bevel: 0.01 })), box(0.12, 0.24, 0.3, 0.2, 0, 0), box(0.12, 0.24, 0.3, -0.2, 0, 0))
    const rings = merge([0.25, 0.17, 0.085].map((y) => turn([[k0 - 0.01, -0.014], [r + 0.005, -0.014], [r + 0.005, 0.014], [k0 - 0.01, 0.014], [k0 - 0.01, -0.014]], 'y', 0, y)), cyl(0.1, B * 1.5, 'x'))
    const fg = new THREE.SphereGeometry(B * 0.88, 22, 14), rg = banks.map((k) => inBank(rods, k)), qg = banks.map((k) => inBank(pis, k))
    const run = cyls.map((q) => {
      const rod = add(rods, rodG, 'steel', rg[q.b]), g = new THREE.Group(); g.position.x = q.x; qg[q.b].add(g); add(pis, pg, 'machined', g); add(pis, rings, 'dark', g)
      const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: '#ff7a1c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.x = q.x; m.raycast = () => {}; qg[q.b].add(m)
      return { q, rod, g, m }
    })
    pis.pieces = cyls.length * 5
    tick.push(() => {
      for (const { q, rod, g, m } of run) {
        const d = cycle(q.c), a = d * DEG, py = pinY(d), qy = T * Math.cos(a), qz = -T * Math.sin(a), top = D + 0.12, room = Math.max(0.09, top - (py + 0.33)), f = flame(d)
        g.position.y = py; rod.position.set(q.x, qy, qz); rod.rotation.x = Math.atan2(-qz, py - qy)
        m.visible = kit.flags.burn && f > 0.02; m.material.opacity = f; m.scale.set(1, Math.min(1, room / 0.6), 1); m.position.y = py + 0.33 + Math.min(0.3, room * 0.45); m.material.color.setHSL(0.075 - 0.04 * (d / 130), 1, 0.45 + 0.3 * f); if (sim.spray) m.material.color.lerp(NITROUS, sim.spray * 0.8)
      }
    })

    const FX = -L - 0.48 - (E < 0 ? 0.12 : 0)
    const fly = tag(part('flywheel', 'Flywheel and ring gear', 'crank', [-2.2, 0, 0], [0.3, 0.62], 'Smooths the power pulses and carries the ring gear for the starter. A light one lets the revs climb and fall faster.', () => `${Math.round(sim.rpm)} rpm`), null, 0)
    const fs = new THREE.Group(); fly.g.add(fs); spinX.push([fs, 1])
    add(fly, merge(turn([[0, -0.1], [1.06, -0.1], [1.12, -0.06], [1.12, 0.1], [1.0, 0.12], [0.46, 0.06], [0.4, 0.14], [0, 0.14]], 'x', FX, 0, 0, 72)), 'dark', fs)
    many(fly, merge(box(0.12, 0.07, 0.05, 0, 0, 0, 0.012)), 'steel', Array.from({ length: 96 }, (_, i) => { const a = i * 3.75; return { p: [FX + 0.04, cos(a) * 1.13, sin(a) * 1.13], d: [0, cos(a), sin(a)] } }), fs)
    many(fly, bolt, 'steel', Array.from({ length: 9 }, (_, i) => ({ p: [FX - 0.1, cos(i * 40) * 0.3, sin(i * 40) * 0.3], d: [-1, 0, 0], s: 1.4 })), fs); many(fly, merge(cyl(0.085, 0.03, 'y')), 'gloss', Array.from({ length: 12 }, (_, i) => ({ p: [FX - 0.11, cos(i * 30) * 0.78, sin(i * 30) * 0.78], d: [-1, 0, 0] })), fs); fly.pieces = 11
    const dmp = tag(part('damper', 'Vibration damper', 'crank', [1.7, 0, 0], [0.34, 0.62], 'Soaks up crankshaft twist. Its rim drives the accessory belt.', () => `${Math.round(sim.rpm)} rpm`), null, 0)
    const ds = new THREE.Group(); dmp.g.add(ds); spinX.push([ds, 1])
    add(dmp, merge(turn([[0, -0.1], [0.2, -0.1], [0.2, 0.1], [0.44, 0.02], [0.44, 0.12], [0.57, 0.12], [0.57, 0.08], ...line(9, 0.06, -0.12).map((x, i) => [i % 2 ? 0.57 : 0.53, x]), [0.57, -0.14], [0, -0.14]], 'x', XA, 0, 0, 60)), 'dark', ds); many(dmp, merge(cyl(0.06, 0.02, 'y')), 'gloss', Array.from({ length: 5 }, (_, i) => ({ p: [XA + 0.065, cos(i * 72) * 0.32, sin(i * 72) * 0.32], d: [1, 0, 0] })), ds); many(dmp, bolt, 'gold', [{ p: [XA + 0.1, 0, 0], d: [1, 0, 0], s: 2.6 }], ds); dmp.pieces = 3
  }

  // ── Heads, valves, camshafts, covers: one set per bank
  const CY = Y0 + 1.02, CZ = 0.47, lean = 17 * DEG
  for (const k of banks) {
    const N = k.b + 1, xs = k.list.map((q) => q.x), mid = (xs[0] + xs[n - 1]) / 2, h = ((n - 1) * P) / 2 + B + 0.2, a = mid - h, z = mid + h, who = nums(k)
    const hd = tag(part(`head${N}`, nm(k, 'cylinder head'), 'head', axis(k, 1.7), [0.46, 0.78], `Covers cylinders ${who}. Four valves per cylinder and a central spark plug.`, temp(24, 84)), 6, k.b ? null : 0), g = inBank(hd, k)
    const U = [[HW, Y0], [HW, Y0 + 1.02], [HW - 0.1, Y0 + 1.02], [HW - 0.12, Y0 + 0.68], [-HW + 0.12, Y0 + 0.68], [-HW + 0.1, Y0 + 1.02], [-HW, Y0 + 1.02], [-HW, Y0]]
    add(hd, merge(prismX(U, a, z, { bevel: 0.02 }), [a + 0.04, z - 0.04].map((x) => box(0.08, 0.98, HW * 2 - 0.06, x, Y0 + 0.5, 0)), xs.map((x) => [turn([[0.14, 0], [0.18, 0], [0.18, 0.72], [0.14, 0.72], [0.14, 0]], 'y', x, Y0 + 0.66), prismX(rrect(0.16, 0.46, 0.06, k.s * (HW + 0.03), Y0 + 0.42), x - 0.34, x + 0.34), prismX(rrect(0.16, 0.46, 0.06, -k.s * (HW + 0.03), Y0 + 0.46), x - 0.34, x + 0.34)]), [1, -1].map((s) => box(z - a - 0.06, 0.06, 0.07, mid, Y0 + 0.82, s * (HW + 0.01)))), 'cast', g)
    add(hd, merge(xs.flatMap((x) => [0.15, -0.15].flatMap((o) => [cyl(0.115, 0.05, 'z', x + o, Y0 + 0.42, k.s * (HW + 0.1)), cyl(0.115, 0.05, 'z', x + o, Y0 + 0.46, -k.s * (HW + 0.1))]))), 'gloss', g); add(hd, merge(xs.map((x) => turn([[0, 0.07], [B * 0.6, 0.05], [B - 0.02, -0.004], [B - 0.02, 0.09], [0, 0.09]], 'y', x, Y0))), 'dark', g); hd.pieces = 1
    const hb = tag(part(`headbolts${N}`, nm(k, 'head bolts'), 'head', axis(k, 2.4), [0.42, 0.72], 'Long bolts that stretch like springs to keep the head clamped down.'), 6)
    many(hb, merge(cyl(0.05, 1.4, 'y', 0, -0.7), cyl(0.09, 0.11, 'y', 0, 0.04, 0, 0.09, 6)), 'dark', Array.from({ length: n + 1 }, (_, i) => xs[0] + P / 2 - i * P).flatMap((x) => [0.62, -0.62].map((q) => ({ p: [Math.min(z - 0.14, Math.max(a + 0.14, x)), Y0 + 0.72, q] }))), inBank(hb, k))

    for (const kind of ['intake', 'exhaust']) {
      const s = kind === 'exhaust' ? k.s : -k.s, ax = V(0, Math.cos(lean), Math.sin(lean) * s), IN = kind === 'intake', Kn = IN ? 'Intake' : 'Exhaust', o = B * 0.4
      let vp = parts.find((q) => q.id === `${kind}valves`)
      if (!vp) vp = tag(part(`${kind}valves`, `${Kn} valves`, 'head', [0, 0, 0], [0.7, 1], IN ? note.valves : 'Let the burnt gas out. They run red hot at full load and cool down through their seats and stems.', () => { const op = cyls.filter((q) => lift(cycle(q.c), kind) > 0.06).map((q) => q.c + 1); return op.length ? `Open: ${op.join(', ')}` : 'Closed' }), null, 0.9)
      const vg = inBank(vp, k), list = k.list.flatMap((q) => [o, -o].map((e) => ({ q, f: V(q.x + e, D + 0.05, B * 0.42 * s) }))), rv = B * (IN ? 0.37 : 0.32), Lv = 0.92, d = ax.toArray(), items = list.map(({ f }) => ({ p: f.toArray(), d, sy: 0.38 }))
      const vm = many(vp, merge(turn([[0, 0], [rv, 0], [rv, 0.02], [rv * 0.6, 0.07], [0.033, 0.16], [0.03, Lv], [0, Lv]], 'y', 0, 0, 0, 22)), IN ? 'machined' : 'castDark', list.map(({ f }) => ({ p: f.toArray(), d })), vg), sp = many(vp, merge(spring(0.092, 1, 6, 0.016)), 'steel', items, vg), rt = many(vp, merge(turn([[0, 0], [0.11, 0], [0.11, 0.03], [0.05, 0.05], [0, 0.05]], 'y', 0, 0, 0, 18)), 'gold', items, vg), v = V(0, 0, 0)
      tick.push(() => {
        list.forEach(({ q, f }, i) => { const l = lift(cycle(q.c), kind) * 0.12; place(vm, i, { p: v.copy(f).addScaledVector(ax, -l).toArray(), d }); place(sp, i, { p: v.copy(f).addScaledVector(ax, 0.5).toArray(), d, sy: 0.38 - l }); place(rt, i, { p: v.copy(f).addScaledVector(ax, 0.87 - l).toArray(), d }) })
        vm.instanceMatrix.needsUpdate = sp.instanceMatrix.needsUpdate = rt.instanceMatrix.needsUpdate = true
      })
      const cp = tag(part(`${kind}cam${N}`, nm(k, `${kind} camshaft`), 'head', axis(k, 2.6, [0, 0, 0]), [0.38, 0.7], `Opens the ${kind} valves for cylinders ${who}. Turns at half crank speed.`, () => `${Math.round(sim.rpm / 2)} rpm`), 5, k.b ? null : 0.6)
      const cs = new THREE.Group(); cs.position.set(0, CY, CZ * s); inBank(cp, k).add(cs); camSpin.push(cs)
      const down = Math.atan2(-ax.z, -ax.y), egg = [...line(15, 100, 260).map((q) => [sin(q) * 0.135, cos(q) * 0.135]), ...line(9, -62, 62).map((q) => [sin(q) * 0.055, 0.185 + cos(q) * 0.055])]
      add(cp, merge(k.list.flatMap((q) => [o, -o].map((e) => prismX(egg, -0.055, 0.055, { bevel: 0.008 }).rotateX(down + ((q.f + LOBE[kind]) / 2) * DEG).translate(q.x + e, 0, 0)))), 'machined', cs)
      add(cp, merge(bar(V(E > 0 ? a + 0.1 : XC - 0.06, 0, 0), V(E > 0 ? XC + 0.06 : z - 0.1, 0, 0), 0.08, 22), xs.map((x) => cyl(0.11, 0.12, 'x', x))), 'steel', cs); cp.pieces = n * 2 + 1
    }
    const cc = tag(part(`camcaps${N}`, nm(k, 'cam caps'), 'head', axis(k, 3.0), [0.36, 0.68], 'Hold both camshafts down against the valve springs.'), 5)
    many(cc, merge(prismX([[0.19, 0], [0.19, 0.06], [0.12, 0.17], [-0.12, 0.17], [-0.19, 0.06], [-0.19, 0], [-0.115, 0], ...line(9, 180, 0).map((q) => [cos(q) * 0.115, sin(q) * 0.115])], -0.05, 0.05, { bevel: 0.01 })), 'cast', xs.flatMap((x) => [CZ, -CZ].map((q) => ({ p: [x, CY, q] }))), inBank(cc, k))
    const cv = tag(part(`cover${N}`, nm(k, 'cam cover'), 'head', axis(k, 3.2), [0.3, 0.6], 'Keeps the oil in and the dirt out, and carries the ignition coils.'), 4, 0, true), cg = inBank(cv, k), y1 = Y0 + 1.04, w = HW + 0.03
    add(cv, merge(prismX([[w, y1], [w, y1 + 0.14], [w - 0.12, y1 + 0.34], [w - 0.3, y1 + 0.42], [0.24, y1 + 0.42], [0.18, y1 + 0.34], [-0.18, y1 + 0.34], [-0.24, y1 + 0.42], [-w + 0.3, y1 + 0.42], [-w + 0.12, y1 + 0.34], [-w, y1 + 0.14], [-w, y1]], a, z, { bevel: 0.045 }), box(z - a + 0.04, 0.07, w * 2 + 0.1, mid, y1 + 0.03, 0, 0.02), line(n * 2 + 1, a + 0.25, z - 0.25).map((x) => [box(0.05, 0.05, 0.3, x, y1 + 0.43, 0.52, 0.015), box(0.05, 0.05, 0.3, x, y1 + 0.43, -0.52, 0.015)])), 'cover', cg)
    bolts(cv, line(n + 2, a + 0.12, z - 0.12).flatMap((x) => [[x, y1 + 0.07, w + 0.02], [x, y1 + 0.07, -w - 0.02]]), 'steel', 1, cg)
    // Ignition and fuel sit on and beside each head.
    const co = tag(part(`coils${N}`, nm(k, 'ignition coils'), 'fuel', axis(k, 3.6), [0.18, 0.48], 'One coil per cylinder, straight on top of its spark plug.', () => (sim.phase === 'running' && sim.fuel ? `${Math.round((sim.rpm / 2) * n)} sparks/min` : 'No spark')), 3, k.b ? null : 0.12), og = inBank(co, k)
    many(co, merge(box(0.3, 0.18, 0.32, 0, 0.1, 0, 0.05), box(0.17, 0.12, 0.17, 0, 0.12, 0.23, 0.03)), 'gloss', xs.map((x) => ({ p: [x, y1 + 0.34, 0] })), og); many(co, merge(cyl(0.1, 0.8, 'y', 0, -0.38)), 'rubber', xs.map((x) => ({ p: [x, y1 + 0.34, 0] })), og); co.pieces = n
    const pl = tag(part(`plugs${N}`, nm(k, 'spark plugs'), 'fuel', axis(k, 2.2), [0.4, 0.7], 'Fire a few degrees before the piston reaches the top. The engine computer picks the moment.', () => (sim.phase === 'running' && sim.fuel ? `${Math.round(sim.advance)}° before top` : 'Waiting')), 5)
    many(pl, merge(turn([[0, 0.6], [0.035, 0.6], [0.035, 0.5], [0.055, 0.48], [0.055, 0.24], [0, 0.24]], 'y')), 'ceramic', xs.map((x) => ({ p: [x, D + 0.07, 0] })), inBank(pl, k)); many(pl, merge(cyl(0.095, 0.12, 'y', 0, 0.22, 0, 0.095, 6), cyl(0.055, 0.2, 'y', 0, 0.08), cyl(0.012, 0.06, 'y', 0, -0.03)), 'steel', xs.map((x) => ({ p: [x, D + 0.07, 0] })), pl.g.children[0]); pl.pieces = n
    if (car.ecu.port) continue
    const inz = -k.s * (HW + 0.16), rl = tag(part(`rail${N}`, nm(k, 'fuel rail and injectors'), 'fuel', axis(k, 1.2, [0, 1.4, 0]), [0.2, 0.52], car.ecu.dual ? 'High-pressure rail and direct injectors for this bank. At light load the port injectors do most of the work instead.' : 'High-pressure rail with one direct injector per cylinder.', () => (sim.pulse ? `${sim.pulse.toFixed(1)} ms pulse` : 'Closed')), 3), rg = inBank(rl, k)
    add(rl, merge(cyl(0.075, z - a - 0.1, 'x', mid, Y0 + 0.1, inz - k.s * 0.14), xs.map((x) => cyl(0.1, 0.12, 'x', x, Y0 + 0.1, inz - k.s * 0.14)), xs.map((x) => bar(V(x, Y0 + 0.12, inz - k.s * 0.12), V(x, Y0 + 0.06, inz + k.s * 0.34), 0.05, 12))), 'steel', rg); rl.pieces = n + 1
    const hp = tag(part(`pump${N}`, nm(k, 'high-pressure pump'), 'fuel', axis(k, 3.4, [-0.8, 0, 0]), [0.2, 0.5], 'Driven by a cam lobe. It lifts fuel to injection pressure.', () => `${Math.round(sim.rail)} bar`), 3), px = E > 0 ? a + 0.3 : z - 0.3
    add(hp, merge(turn([[0, 0], [0.2, 0], [0.2, 0.06], [0.16, 0.1], [0.16, 0.3], [0.12, 0.35], [0, 0.35]], 'y', px, y1 + 0.42, -k.s * 0.5), cyl(0.045, 0.26, 'x', px + 0.2, y1 + 0.62, -k.s * 0.5)), 'machined', inBank(hp, k)); hp.pieces = 1
  }

  // ── Timing drive: one chain per bank
  const RS = 0.25
  {
    const ch = tag(part('chain', car.belt ? 'Timing belt' : inline ? 'Timing chain' : 'Timing chains', 'head', [E * 1.6, 0, 0], [0.42, 0.74], car.belt ? 'A toothed rubber belt drives the camshafts at exactly half crank speed.' : `${inline ? 'The chain' : 'One chain for each bank'} ties the camshafts to the crank at exactly half speed.${E < 0 ? ' They run at the gearbox end.' : ''}`, () => `${((sim.rpm / 60) * Math.PI * RS * 0.2).toFixed(1)} m/s`), 5, 0.6)
    const vv = tag(part('phasers', car.ecu.cam[0] === 'Cam timing' || car.ecu.vtec || car.ecu.seq ? 'Cam sprockets' : 'Cam phasers', 'head', [E * 2.2, 0, 0], [0.36, 0.68], car.ecu.cam[0] === 'Cam timing' || car.ecu.vtec || car.ecu.seq ? 'Fixed to the camshafts, and twice the size of the crank sprocket.' : `${car.ecu.cam[0]}: the engine computer swings each camshaft against its sprocket to suit speed and load.`, () => (car.ecu.cam[0] === 'Cam timing' || car.ecu.vtec || car.ecu.seq ? `${Math.round(sim.rpm / 2)} rpm` : `${Math.round(sim.cams)}° shift`)), 5), cs = tag(part('cranksprocket', 'Crank sprockets', 'head', [E * 1.0, 0, 0], [0.6, 0.92], 'Half the size of the cam sprockets: two crank turns for every cam turn.', () => `${Math.round(sim.rpm)} rpm`), 7)
    const teeth = (r, N) => prismX(Array.from({ length: N * 4 }, (_, i) => { const q = -(i / (N * 4)) * 360, rr = i % 4 < 2 ? r + 0.025 : r - 0.03; return [sin(q) * rr, cos(q) * rr] }), -0.03, 0.03, { bevel: 0 })
    const cg = new THREE.Group(); cs.g.add(cg); spinX.push([cg, 1])
    for (const k of banks) {
      const x = XC + E * (k.b ? 0.16 : 0), path = wrap([[0, 0, RS + 0.01], [CZ, CY, 0.44], [-CZ, CY, 0.44]]), m = 2 * Math.round(path.length / 0.21), pt = path.length / m, g = inBank(ch, k), v = V(0, 0, 0)
      if (car.belt) {
        add(ch, merge(prismX(swell(path.pts, 0.045), x - 0.09, x + 0.09, { bevel: 0, holes: [path.pts] })), 'belt', g)
        const teethM = many(ch, merge(box(0.17, 0.035, 0.05, 0, 0, 0, 0.01)), 'rubber', Array.from({ length: m }, () => ({ p: [0, 0, 0] })), g)
        tick.push(() => { const off = -(sim.theta * DEG) * RS; for (let i = 0; i < m; i++) { const [cz, cy, an] = path.pointAt(i * pt + off); dummy.position.set(x, cy + Math.cos(an) * -0.055, cz + Math.sin(an) * 0.055); dummy.rotation.set(-an, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); teethM.setMatrixAt(i, dummy.matrix) } teethM.instanceMatrix.needsUpdate = true })
      } else {
      const link = (w, h) => merge(box(0.016, h, pt * 1.35, w, 0, 0, 0.007), box(0.016, h, pt * 1.35, -w, 0, 0, 0.007), cyl(0.024, w * 2 + 0.02, 'x', 0, 0, pt / 2, 0.024, 7)), mk = (geo, c) => many(ch, geo, c, Array.from({ length: m / 2 }, () => ({ p: [0, 0, 0] })), g), A = mk(link(0.05, 0.075), 'steel'), C = mk(link(0.033, 0.07), 'dark')
      tick.push(() => { const off = -(sim.theta * DEG) * RS; for (let i = 0; i < m; i++) { const [cz, cy, an] = path.pointAt(i * pt + off); dummy.position.set(x, cy, cz); dummy.rotation.set(-an, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); (i % 2 ? A : C).setMatrixAt(i >> 1, dummy.matrix) } A.instanceMatrix.needsUpdate = C.instanceMatrix.needsUpdate = true })
      add(ch, merge([1, -1].map((s) => tube([[x, 0.42, s * 0.3], [x, D * 0.6, s * 0.58], [x, CY - 0.4, s * (CZ + 0.38)]], 0.045, 22, 9))), 'plastic', g)
      }
      for (const s of [1, -1]) { const q = new THREE.Group(); q.position.set(0, CY, CZ * s); (vv.g.children[k.b] || inBank(vv, k)).add(q); camSpin.push(q); add(vv, merge(teeth(0.43, 32).translate(x, 0, 0)), 'dark', q); add(vv, merge(turn([[0, 0.03], [0.32, 0.03], [0.34, 0.06], [0.34, 0.13], [0.14, 0.15], [0.12, 0.2], [0, 0.2]], 'x').scale(E, 1, 1).translate(x, 0, 0)), s === k.s ? 'machined' : 'gold', q) }
      add(cs, merge(teeth(RS, 18).translate(x, 0, 0)), 'gold', cg)
    }
    ch.pieces = banks.length; vv.pieces = banks.length * 2
    // A slim case for each chain, so the V stays open and the accessories stay in view.
    const tc = tag(part('timingcover', inline ? 'Timing cover' : 'Timing covers', 'head', [E * 2.4, 0.4, 0], [0.26, 0.58], car.belt ? 'Covers that keep dirt off the timing belt.' : 'Oil-tight cases over the timing drive.'), 4, 0, true)
    const rim = [[0, 0, 0.5], [CZ, CY, 0.53], [-CZ, CY, 0.53]], shell = wrap(rim, 130).pts
    for (const k of banks) {
      const x = XC + E * (k.b ? 0.16 : 0), x0 = x - E * 0.14, x1 = x + E * 0.17, lo = Math.min(x0, x1), hi = Math.max(x0, x1), face = E > 0 ? hi : lo, g = inBank(tc, k)
      add(tc, merge(prismX(shell, lo, hi, { bevel: 0, holes: [swell(shell, -0.06)] }), prismX(shell, E > 0 ? face : face - 0.05, E > 0 ? face + 0.05 : face, { bevel: 0.015, holes: [[0, 0, 0.32]] }), prismX(swell(shell, 0.07), E > 0 ? lo : hi - 0.05, E > 0 ? lo + 0.05 : hi, { bevel: 0.01, holes: [swell(shell, -0.06)] }), rim.slice(1).map(([z, y]) => turn([[0, 0], [0.34, 0], [0.32, 0.05], [0.13, 0.08], [0, 0.08]], 'x').scale(E, 1, 1).translate(face + E * 0.04, y, z)), line(3, 0.9, CY - 0.8).map((y) => box(0.04, 0.05, 0.7, face + E * 0.06, y, 0, 0.015))), 'castDark', g)
      bolts(tc, swell(shell, 0.025).filter((_, i) => i % 9 === 0).map(([z, y]) => [E > 0 ? lo + 0.05 : hi - 0.05, y, z, E, 0, 0]), 'steel', 1, g)
    }
    if (E < 0) { const fc = tag(part('frontcover', 'Front cover', 'block', [1.0, 0, 0], [0.4, 0.68], 'Closes the front of the crankcase and holds the crank seal.'), 4); add(fc, merge(prismX(rrect(2.0, 1.7, 0.3, 0, 0.0), L, L + 0.12, { bevel: 0.03, holes: [[0, 0, 0.26]] }), line(3, 0.35, 0.7).map((y) => box(0.05, 0.05, 1.3, L + 0.13, y, 0, 0.02))), 'cast'); bolts(fc, rrect(1.84, 1.54, 0.2, 0, 0, 1).map(([z, y]) => [L + 0.12, y, z, 1, 0, 0])) }
  }

  // ── Accessories and belt
  {
    const X1 = XA, w = inline ? { alt: [-1.3, 1.25], ac: [-1.25, -0.3], wp: [0.35, 1.2] } : flat ? { alt: [-1.05, 1.32], ac: [1.05, 1.32], wp: [0.95, -0.55] } : { alt: [-1.28, 0.05], ac: [1.28, 0.05], wp: [0, 1.35] }
    const pulley = (p, [z, y], r, ratio, m = 'dark') => { const g = new THREE.Group(); g.position.set(X1, y, z); p.g.add(g); spinX.push([g, ratio]); add(p, merge(turn([[0, 0.06], [0.08, 0.06], [0.1, 0.02], [r - 0.07, 0], [r - 0.05, 0.09], [r, 0.09], ...line(7, 0.07, -0.07).map((x, i) => [i % 2 ? r : r - 0.03, x]), [r, -0.09], [0, -0.09]], 'x')), m, g); many(p, merge(cyl(0.05, 0.02, 'y')), 'gloss', Array.from({ length: 5 }, (_, i) => ({ p: [0.02, cos(i * 72) * r * 0.55, sin(i * 72) * r * 0.55], d: [1, 0, 0], s: r * 2.2 })), g) }
    const al = tag(part('alternator', 'Alternator', 'block', [1.2, 0.5, -1.4], [0.32, 0.6], 'Makes electricity for the injectors, coils and the engine computer itself.', () => `${(sim.phase === 'running' ? 14.1 : sim.phase === 'cranking' ? 10.4 : 12.6).toFixed(1)} V`), 3)
    add(al, merge(turn([[0, -0.75], [0.3, -0.75], [0.35, -0.68], [0.36, -0.1], [0.3, 0], [0.1, 0.04], [0, 0.04]], 'x', X1 - 0.14, w.alt[1], w.alt[0]), Array.from({ length: 14 }, (_, i) => box(0.42, 0.045, 0.03, X1 - 0.5, w.alt[1] + cos(i * 25.7) * 0.36, w.alt[0] + sin(i * 25.7) * 0.36, 0.01))), 'cast'); pulley(al, w.alt, 0.22, 2.6); al.pieces = 2
    const ac = tag(part('accompressor', 'A/C compressor', 'block', [1.2, 0.4, 1.4], [0.32, 0.6], 'Pumps refrigerant for the cabin.'), 3); add(ac, merge(turn([[0, -0.8], [0.26, -0.8], [0.31, -0.72], [0.32, -0.08], [0, 0]], 'x', X1 - 0.12, w.ac[1], w.ac[0]), box(0.4, 0.2, 0.2, X1 - 0.5, w.ac[1] + 0.3, w.ac[0], 0.05)), 'castDark'); pulley(ac, w.ac, 0.3, 1.9, 'gloss'); ac.pieces = 2
    const wp = tag(part('waterpump', 'Water pump', 'block', [1.6, 0, 0], [0.32, 0.6], 'Pushes coolant through both banks.', () => `${Math.round(sim.rpm * 0.05)} l/min`), 3); add(wp, merge(turn([[0, -0.24], [0.3, -0.24], [0.33, -0.08], [0.16, 0], [0, 0.02]], 'x', X1 - 0.08, w.wp[1], w.wp[0])), 'cast'); pulley(wp, w.wp, 0.28, 2.04, 'steel'); wp.pieces = 2
    const bp = tag(part('belt', 'Accessory belt', 'block', [2.2, 0.2, 0], [0.3, 0.58], 'One ribbed belt turns the alternator, water pump and air-conditioning compressor.', () => `${((sim.rpm / 60) * Math.PI * 0.114).toFixed(1)} m/s`), 3), path = wrap([[0, 0, 0.575], [...w.alt, 0.225], [...w.ac, 0.305], [...w.wp, 0.285]], 260).pts
    add(bp, merge(prismX(swell(path, 0.035), X1 - 0.08, X1 + 0.08, { bevel: 0, holes: [path] })), 'belt')
    const FS = inline ? -1 : 1, of = tag(part('oilfilter', 'Oil filter and cooler', 'block', [0.4, -0.6, (inline ? -1 : 1) * 1.8], [0.4, 0.68], 'Cleans the oil, then passes it through an oil-to-water cooler.', temp(24, 94)), 3), fy = flat ? -1.0 : inline ? 0.35 : -0.5
    add(of, merge(box(0.7, 0.28, 0.3, L * 0.45, fy, FS * 1.22, 0.05), line(6, 0, 0.3).map((d) => box(0.76, 0.024, 0.36, L * 0.45, fy + 0.18 + d * 0.8, FS * 1.26, 0.01))), 'cast'); add(of, merge(turn([[0, 0.55], [0.13, 0.55], [0.2, 0.48], [0.22, 0], [0, 0]], 'y').rotateX(Math.PI).translate(L * 0.45, fy - 0.12, FS * 1.28)), 'plastic')
  }

  // ── Exhaust, and turbos where the car has them
  const lanes = []
  const lane = (c, m, r, kind) => lanes.push({ c, n: m, r, kind })
  const air = { ...kit, car, tag, L, HW, Y0, D, lane, cyls, banks, note, XA, W, inBank }
  if (inline) inlineAir(air)
  else if (flat && turbo) boxerAir(air)
  else {
  for (const k of banks) {
    const N = k.b + 1, s = k.s, who = nums(k), port = (x) => W(k.phi, x, Y0 + 0.42, s * (HW + 0.1)), out = W(k.phi, 0, Y0 + 0.42, s * (HW + 0.45))
    const flange = (p, g) => add(p, merge(k.list.map((q) => prismX(rrect(0.07, 0.48, 0.03, s * (HW + 0.13), Y0 + 0.42), q.x - 0.33, q.x + 0.33, { bevel: 0.012 }))), 'manifold', g)
    if (!turbo) {
      const hdr = tag(part(`downpipe${N}`, nm(k, 'headers'), 'exhaust', [-0.4, -1.6, s * 2.2], [0.12, 0.46], `${n} equal-length pipes for cylinders ${who}. Matched lengths let each pulse help pull out the next.`, temp(25, 780)), 2, k.b ? null : 0)
      const cy = flat ? -1.62 : -0.35, cz = s * (flat ? 2.35 : 2.55), cx = -L * 0.55, coll = V(cx, cy, cz), g = []
      k.list.forEach((q, i) => {
        const a = port(q.x), spread = (i - (n - 1) / 2) * 0.2, c = flat
          ? curve([a.toArray(), [q.x, out.y - 0.05, out.z], [q.x - 0.1, -1.42 - (i % 2) * 0.12, out.z - s * (0.12 + spread * 0.4)], [(q.x + cx) / 2, -1.6 + (i % 2) * 0.1, cz + spread], [cx + 0.35, cy, cz + spread * 0.5], coll.toArray()])
          : curve([a.toArray(), [q.x, out.y, out.z], [q.x - 0.05, out.y - 0.5, out.z + s * 0.32], [q.x - 0.25 - 0.1 * i, 0.15 + spread * 0.7, 2.9 * s], [(q.x + cx) / 2 - 0.1, -0.2 + spread * 0.9, 2.75 * s], [cx + 0.3, cy + spread * 0.5, cz], coll.toArray()])
        g.push(tube(c, 0.145, 54, 16)); lane(c, 15, 0.08, 'burnt')
      })
      add(hdr, merge(g), 'manifold'); flange(hdr, inBank(hdr, k))
      const ct = tag(part(`cat${N}`, nm(k, 'catalyst and tailpipe'), 'exhaust', [-2.6, -0.8, s * 1.2], [0.06, 0.36], 'The headers merge here and run through the catalytic converter to the tailpipe.', temp(25, 640)), 2, k.b ? 0 : null), pc = curve([coll.toArray(), [cx - 0.6, cy - 0.02, cz], [cx - 1.5, cy, cz], [-L - 0.75, cy + 0.02, cz - s * 0.15], [-L - 1.6, flat ? -1.3 : 0.1, s * 1.55], [-L - 2.2, flat ? -1.2 : 0.35, s * 1.1]])
      add(ct, merge(tube(pc, (t) => 0.25 + 0.17 * Math.max(0, Math.min(1, (0.15 - Math.abs(t - 0.3)) / 0.04)), 90, 22), collar(pc, 0.02, 0.33, 0.1), collar(pc, 0.985, 0.31, 0.08)), 'tinted'); lane(pc, 52, 0.15, 'burnt')
      continue
    }
    // Twin turbos, low on each side.
    const X = -0.35, Y = 0.1, Z = s * 2.95, w = [0.14, 0.5], word = k.label, m = tag(part(`exhaustmanifold${N}`, `${word} exhaust manifold`, 'exhaust', [0, 0.6, s * 1.9], [0.24, 0.56], `Gathers cylinders ${who} and aims their pulses at one turbine.`, temp(30, 880)), 2, k.b ? null : 0), inlet = V(X - 0.42, Y + 0.62, Z - s * 0.62), g = []
    k.list.forEach((q, i) => { const a = port(q.x), c = curve([a.toArray(), [q.x, out.y, out.z], [q.x * 0.7 + inlet.x * 0.3, out.y - 0.25, out.z + s * 0.12], [inlet.x + (q.x - inlet.x) * 0.22, inlet.y + 0.3, inlet.z + s * (0.08 + (i % 2) * 0.05)], inlet.toArray()]); g.push(tube(c, 0.15, 34, 16)); lane(c, 13, 0.08, 'burnt') })
    add(m, merge(g, turn([[0, 0], [0.28, 0], [0.28, 0.08], [0.2, 0.12], [0.2, 0.3], [0, 0.3]], 'y', inlet.x, inlet.y - 0.03, inlet.z)), 'manifold'); flange(m, inBank(m, k))
    const spinner = (p) => { const h = new THREE.Group(); h.position.set(X, Y, Z); p.g.add(h); shafts.push(h); return h }
    const rpmT = () => `${(Math.round(sim.turbo * 160) * 1000).toLocaleString('en')} rpm`
    const th = tag(part(`turbine${N}`, `${word} turbine housing`, 'turbo', [-0.8, -0.2, s * 2.2], w, 'Exhaust squeezes through this scroll onto the turbine wheel. It glows at full load.', temp(30, 900)), 2, k.b ? null : 0), tv = volutePath({ x: X - 0.42, y: Y, z: Z, R: 0.36, r0: 0.1, r1: 0.23, dir: s, rot: (-s * Math.PI) / 2, out: 0.42 })
    add(th, merge(tube(tv.c, tv.radius, 72, 18), turn([[0.32, 0.12], [0.44, 0.1], [0.44, -0.1], [0.36, -0.18], [0.36, -0.36], [0.43, -0.36], [0.43, -0.43], [0.31, -0.43], [0.31, 0.12]], 'x', X - 0.42, Y, Z), collar(tv.c, 0.985, 0.3, 0.09)), 'turbine')
    const tw = tag(part(`turbinewheel${N}`, `${word} turbine wheel`, 'turbo', [-0.4, -0.2, s * 2.2], w, 'Spun by the exhaust, on one shaft with the compressor wheel.', rpmT), 2), t1 = spinner(tw); add(tw, impeller(0.3, 0.26, 11, 0.9, -1).translate(-0.34, 0, 0), 'hotBlades', t1); add(tw, merge(cyl(0.05, 0.8, 'x', 0.05)), 'steel', t1)
    const hc = tag(part(`core${N}`, `${word} bearing housing`, 'turbo', [0, -0.2, s * 2.2], w, 'Oil-fed bearings between the red-hot side and the merely warm one.', () => (sim.rpm > 200 ? 'Oil fed' : 'Idle')), 2); add(hc, merge(turn([[0.07, -0.2], [0.34, -0.2], [0.34, -0.14], [0.2, -0.1], [0.18, 0.02], [0.24, 0.08], [0.4, 0.1], [0.4, 0.16], [0.07, 0.16]], 'x', X, Y, Z), box(0.18, 0.7, 0.18, X, Y, Z)), 'iron')
    const cw = tag(part(`compwheel${N}`, `${word} compressor wheel`, 'turbo', [0.4, -0.2, s * 2.2], w, 'Flings air outwards and packs it into the charge pipe.', rpmT), 2), t2 = spinner(cw); add(cw, impeller(0.33, 0.3, 12, -0.9).translate(0.24, 0, 0), 'blades', t2)
    const cz = tag(part(`compressor${N}`, `${word} compressor housing`, 'turbo', [0.9, -0.2, s * 2.2], w, 'Fresh air enters at the centre and leaves the scroll under boost.', () => `${sim.boost.toFixed(2)} bar`), 2, k.b ? 0 : null), cv = volutePath({ x: X + 0.42, y: Y, z: Z, R: 0.38, r0: 0.09, r1: 0.22, dir: -s, rot: (s * Math.PI) / 2, out: 0.42 })
    add(cz, merge(tube(cv.c, cv.radius, 72, 18), turn([[0.35, -0.24], [0.52, -0.24], [0.52, -0.16], [0.44, -0.06], [0.42, 0.14], [0.31, 0.24], [0.3, 0.46], [0.33, 0.46], [0.33, 0.52], [0.26, 0.52], [0.26, 0.2], [0.35, 0.05], [0.35, -0.24]], 'x', X + 0.42, Y, Z), collar(cv.c, 0.985, 0.25, 0.08)), 'cast')
    const wg = tag(part(`wastegate${N}`, `${word} wastegate actuator`, 'turbo', [0, 0.6, s * 2.8], [0.1, 0.4], 'Opens a flap that lets exhaust bypass the turbine when the computer has the boost it asked for.', () => (sim.boost > MAX_BOOST * 0.86 ? 'Trimming' : sim.rpm ? 'Shut' : 'Parked')), 2); add(wg, merge(box(0.4, 0.28, 0.24, X + 0.02, Y - 0.5, Z + s * 0.3, 0.06)), 'plastic'); add(wg, merge(bar(V(X - 0.15, Y - 0.48, Z + s * 0.32), V(X - 0.68, Y - 0.24, Z + s * 0.38), 0.025)), 'steel')
    const dp = tag(part(`downpipe${N}`, `${word} downpipe and catalyst`, 'exhaust', [-2.4, -0.6, s * 1.4], [0.06, 0.36], 'Spent gas leaves the turbine and heads for the catalyst and tailpipe.', temp(25, 640)), 2, k.b ? 0 : null), pc = curve([[X - 0.86, Y, Z], [X - 1.3, Y - 0.02, Z], [X - 2.1, Y - 0.05, Z - s * 0.1], [-L - 1.0, Y, Z - s * 0.5], [-L - 1.7, Y + 0.2, s * 1.7], [-L - 2.3, Y + 0.35, s * 1.2]]); add(dp, merge(tube(pc, (t) => 0.26 + 0.18 * Math.max(0, Math.min(1, (0.16 - Math.abs(t - 0.36)) / 0.04)), 90, 22), collar(pc, 0.006, 0.4, 0.09), collar(pc, 0.985, 0.32, 0.08)), 'tinted'); lane(pc, 52, 0.15, 'burnt')
    // Inlet from the front, charge air through a cooler beside the engine and up into the plenum.
    const ip = tag(part(`inlet${N}`, `${word} turbo inlet pipe`, 'intake', [1.6, -0.2, s * 1.4], [0.04, 0.32], 'Filtered air on its way to the compressor.', () => `Flow ${Math.round((sim.rpm / REDLINE) * sim.load * 100)} %`), 1), pi = curve([[L + 1.1, 0.35, s * 2.6], [L + 0.4, 0.3, s * 2.8], [X + 1.6, Y + 0.04, Z], [X + 0.93, Y, Z]]); add(ip, merge(tube(pi, 0.28, 50, 20), line(4, 0.35, 0.6).map((t) => collar(pi, t, 0.305, 0.05))), 'plastic'); lane(pi, 34, 0.16, 'cold')
    const ic = tag(part(`intercooler${N}`, `${word} intercooler`, 'intake', [0.4, 1.2, s * 2.6], [0.05, 0.36], 'Cools the compressed air in one of the side scoops before it reaches the engine.', () => `${Math.round(24 + Math.max(0, sim.boost) * 18)} °C out`), 1, k.b ? null : 0), ix = X + 0.42, iz = s * 3.6
    add(ic, merge(box(1.5, 0.16, 0.6, ix + 0.4, 1.05, iz, 0.06), box(1.5, 0.16, 0.6, ix + 0.4, 2.25, iz, 0.06), line(8, 1.2, 2.1).map((y) => box(1.42, 0.035, 0.44, ix + 0.4, y, iz, 0.01))), 'machined'); add(ic, merge(line(34, ix - 0.28, ix + 1.08).map((x) => at(new THREE.PlaneGeometry(0.42, 1.05), x, 1.65, iz, 0, Math.PI / 2))), 'fins')
    const hot = curve([cv.end.toArray(), [cv.end.x, cv.end.y + 0.15, cv.end.z], [ix, 0.95, iz], [ix, 1.02, iz]]), cp = tag(part(`chargepipe${N}`, `${word} charge pipe`, 'intake', [0.8, 2.0, s * 1.2], [0.04, 0.34], 'Cool, dense air on its way over the cam cover to the plenum.', () => `${sim.boost.toFixed(2)} bar`), 1, k.b ? 0 : null), cold = curve([[ix + 0.9, 2.3, iz], [ix + 1.0, 2.75, iz - s * 0.05], [L + 0.35, 3.35, s * 3.1], [L + 0.75, 3.72, s * 2.0], [L + 0.7, 3.78, s * 1.0], [L + 0.35, 3.78, s * 0.62], [L + 0.12, 3.78, s * 0.6]])
    add(cp, merge(tube(cold, 0.21, 80, 20), tube(hot, 0.19, 20, 18)), 'machined'); add(cp, merge([[cold, 0.03], [cold, 0.97], [cold, 0.5]].map(([c, t]) => collar(c, t, 0.245, 0.17))), 'rubber'); lane(cold, 60, 0.13, 'cold'); lane(hot, 14, 0.12, 'hot')
  }

  // ── Intake above the engine
  {
    const twin = turbo, PY = flat ? 2.55 : 3.78, bottom = PY - 0.36
    const top = tag(part('plenum', twin ? 'Intake plenums' : 'Intake plenum', 'intake', [0, 3.0, 0], [0.12, 0.46], note.plenum, () => `${(1 + sim.boost).toFixed(2)} bar abs`), 1, 0)
    const shape = (w, h, cz, x0, x1) => merge(prismX(rrect(w, h, h * 0.36, cz, PY), x0, x1, { bevel: 0.09 }), line(Math.round((x1 - x0) / 0.34), x0 + 0.25, x1 - 0.25).map((x) => box(0.05, 0.05, w * 0.78, x, PY + h / 2, cz, 0.02)))
    if (twin) for (const k of banks) add(top, shape(1.02, 0.84, k.s * 0.6, -L + 0.2, L - 0.1), 'cover')
    else add(top, shape(flat ? 1.9 : 1.9, flat ? 0.78 : 0.86, 0, -L + 0.15, L - 0.15), flat ? 'crinkle' : 'cover')
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8
    const write = () => { const g = cv.getContext('2d'); g.clearRect(0, 0, 1024, 160); g.fillStyle = '#e4e7ea'; g.textAlign = 'center'; g.font = '600 118px "IBM Plex Sans", Arial, sans-serif'; g.fillText(car.engine, 512, 122, 980); tx.needsUpdate = true }
    write(); document.fonts?.ready.then(write)
    const plate = tag(part('topcover', 'Name plate', 'intake', [0, 3.6, 0], [0.02, 0.3], `${car.model}. ${car.layout}, ${car.aspiration.toLowerCase()}.`), 0), hgt = twin ? 0.42 : 0.4
    add(plate, merge(box(2.4, 0.06, 0.5, 0, PY + hgt + 0.05, 0, 0.025)), 'gloss')
    const txt = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.344), new THREE.MeshStandardMaterial({ map: tx, transparent: true, metalness: 0.6, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 })); txt.rotation.x = -Math.PI / 2; txt.position.set(0, PY + hgt + 0.083, 0); txt.userData = { part: plate, base: txt.material, decal: true }; plate.g.add(txt); plate.meshes.push(txt)

    const rn = tag(part('runners', 'Intake runners', 'intake', [0, 2.2, 0], [0.16, 0.5], 'Length is tuned so that pressure waves arrive just as the valves open and push in extra air.', () => `Flow ${Math.round((sim.rpm / REDLINE) * (0.2 + 0.8 * sim.load) * 100)} %`), 1, 0), tubes = [], itb = []
    for (const k of banks) for (const q of k.list) {
      const s = k.s, e = W(k.phi, q.x, Y0 + 0.46, -s * (HW + 0.1)), e2 = W(k.phi, q.x, Y0 + 0.46, -s * (HW + 0.32))
      const c = flat ? curve([[q.x, PY - 0.05, s * 0.85], [q.x, PY - 0.03, s * 1.3], [q.x, PY - 0.25, s * 2.0], [q.x, e2.y + 0.42, e2.z - s * 0.12], [q.x, e2.y, e2.z], e.toArray()]) : curve([[q.x, bottom + 0.12, s * (twin ? 0.62 : 0.5)], [q.x, bottom - 0.2, s * (twin ? 0.72 : 0.62)], [q.x, e2.y + 0.12, e2.z - s * 0.04], [q.x, e2.y - 0.02, e2.z + s * 0.02], e.toArray()])
      tubes.push(tube(c, 0.165, 36, 16)); itb.push(c)
      const inner = W(k.phi, q.x, D + 0.1, 0); lane(new THREE.CatmullRomCurve3([...c.getPoints(10), W(k.phi, q.x, D + 0.35, -s * 0.4), inner]), 18, 0.09, 'cold')
    }
    add(rn, merge(tubes), flat ? 'machined' : 'cast'); rn.pieces = n * 2
    const tb = tag(part('throttle', flat ? 'Individual throttles' : 'Throttle bodies', 'intake', flat ? [0, 1.6, 0] : [1.6, 1.0, 0], [0.12, 0.44], note.throttle, () => `${Math.round(sim.phase === 'running' ? 4 + sim.throttle * 96 : 0)} % open`), 1, 0), plates = []
    const disc = (r) => merge(cyl(r, 0.018, 'x'), cyl(0.02, r * 2.2, 'y'))
    if (flat) { add(tb, merge(itb.map((c) => [collar(c, 0.34, 0.225, 0.2), collar(c, 0.27, 0.245, 0.04), collar(c, 0.41, 0.245, 0.04)]), [1, -1].map((s) => { const y = itb[0].getPointAt(0.34); return cyl(0.03, L * 1.45, 'x', 0, y.y + 0.22, s * Math.abs(y.z)) })), 'gold'); tb.pieces = 6 } else {
      for (const s of [1, -1]) { const x = twin ? L - 0.02 : L + 0.02, z = s * (twin ? 0.6 : 0.52); add(tb, merge(turn([[0.23, -0.2], [0.35, -0.2], [0.35, -0.12], [0.29, -0.08], [0.29, 0.1], [0.27, 0.18], [0.23, 0.18], [0.23, -0.2]], 'x', x, PY, z), box(0.26, 0.24, 0.22, x, PY + 0.33, z, 0.05)), 'cast'); const g = new THREE.Group(); g.position.set(x, PY, z); tb.g.add(g); add(tb, disc(0.225), 'gold', g); plates.push(g) }
      tick.push(() => { for (const g of plates) g.rotation.y = (sim.phase === 'running' ? 0.06 + sim.throttle * 0.94 : 0) * 1.45 })
    }
    const ab = tag(part('airbox', 'Air filter boxes', 'intake', [2.4, 0.4, 0], [0, 0.26], 'Pleated filters clean the air before it reaches the engine.', () => `${Math.round(sim.torque * sim.rpm * 0.00022)} kg/h air`), 0, 0)
    const crate = (x, y, z, d) => { add(ab, merge(prismX(rrect(d, 0.52, 0.1, z, y - 0.14), x, x + 0.95, { bevel: 0.05 }), prismX(rrect(d + 0.08, 0.09, 0.03, z, y + 0.14), x - 0.03, x + 0.98, { bevel: 0.02 }), prismX(rrect(d - 0.04, 0.24, 0.08, z, y + 0.28), x + 0.02, x + 0.93, { bevel: 0.05 }), line(5, z - d * 0.34, z + d * 0.34).map((q) => box(0.8, 0.035, 0.045, x + 0.48, y + 0.41, q, 0.012))), 'plastic'); add(ab, merge(line(Math.round(d / 0.08), z - d * 0.42, z + d * 0.42).map((q) => box(0.03, 0.34, 0.028, x + 0.97, y - 0.14, q, 0.008))), 'cover') }
    if (twin) for (const s of [1, -1]) crate(L + 0.85, 0.35, s * 2.55, 1.15)
    else if (flat) { crate(L + 0.75, PY + 0.05, 0, 2.2); const c = curve([[L + 0.85, PY, 0], [L + 0.4, PY, 0], [L - 0.25, PY, 0]]); add(ab, merge(tube(c, 0.33, 14, 22), collar(c, 0.5, 0.37, 0.12)), 'rubber'); lane(curve([[L + 1.6, PY, 0], [L - 0.2, PY, 0], [0, PY, 0], [-L + 0.6, PY, 0]]), 70, 0.24, 'cold') }
    else for (const s of [1, -1]) { crate(L + 1.0, PY + 0.02, s * 1.0, 1.5); const c = curve([[L + 1.1, PY, s * 0.85], [L + 0.6, PY, s * 0.6], [L + 0.14, PY, s * 0.52]]); add(ab, merge(tube(c, 0.26, 18, 20), collar(c, 0.5, 0.29, 0.06)), 'rubber'); lane(curve([[L + 1.8, PY, s * 1.0], [L + 0.6, PY, s * 0.6], [L * 0.3, PY, s * 0.45], [-L + 0.5, PY, s * 0.4]]), 56, 0.18, 'cold') }
    ab.pieces = flat ? 3 : 4
    if (car.ecu.dual) {
      const pi = tag(part('portinjectors', 'Port injectors', 'fuel', [0, 2.6, 0], [0.18, 0.5], 'Spray into the runners at light load. That mixes the fuel better and keeps the intake valves clean.', () => (sim.pulse ? `${Math.round((1 - sim.direct * 0.7) * 100)} % of fuel` : 'Closed')), 1)
      for (const k of banks) { const pts = k.list.map((q) => itb[q.c].getPointAt(0.42)), y = pts[0].y + 0.1, z = pts[0].z + k.s * 0.3; add(pi, merge(cyl(0.06, L * 1.75, 'x', 0, y, z), pts.map((p) => bar(V(p.x, y, z), V(p.x, p.y - 0.06, p.z + k.s * 0.1), 0.045, 12))), 'gold') } pi.pieces = n * 2 + 2
    }
    const hr = tag(part('harness', 'Engine harness', 'fuel', [0, 2.6, -1.0], [0.1, 0.42], `Every sensor, coil and injector is wired to the ${car.ecu.unit}.`, () => (sim.phase === 'off' ? 'Asleep' : 'Live')), 0)
    add(hr, merge(banks.map((k) => { const p = (x, h, q) => W(k.phi, x, Y0 + h, q).toArray(); return tube([p(L - 0.3, 1.62, k.s * 0.36), p(0, 1.64, k.s * 0.36), p(-L + 0.3, 1.62, k.s * 0.36), p(-L - 0.05, 1.2, k.s * 0.1), [-L - 0.15, flat ? 1.2 : 1.9, k.s * 0.4]], 0.045, 60, 10) }), box(0.12, 0.7, 0.9, -L - 0.2, flat ? 1.35 : 2.05, 0, 0.04)), 'rubber')
    if (!flat) { const hd = tag(part('hoses', 'Coolant hoses', 'block', [1.4, 1.2, 0], [0.08, 0.36], 'Carry coolant from both heads out to the radiators.', temp(24, 66)), 0); add(hd, merge([1, -1].map((s) => tube([[L - 0.1, 2.3, s * 1.15], [L + 0.45, 2.45, s * 0.95], [XA + 0.35, 2.2, s * 0.55], [XA + 0.3, 1.75, s * 0.28], [XA - 0.12, 1.5, s * 0.12]], 0.12, 44, 14))), 'rubber') } else { const hd = tag(part('hoses', 'Coolant pipes', 'block', [0.8, -0.8, 0], [0.08, 0.36], 'Carry coolant all the way from the engine to the radiators in the nose.', temp(24, 66)), 0); add(hd, merge([1, -1].map((s) => tube([[XA - 0.35, -0.75 - (s + 1) * 0.08, 1.05], [L + 0.2, -1.12, 1.45], [0, -1.2, 1.62 + s * 0.12], [-L * 0.8, -1.22, 1.6 + s * 0.12]], 0.11, 40, 14))), 'rubber') }
  }

  }

  kit.settle()
  const fix = { crank: [xAt(0, n - 1), 0.1, 0.3], block: inline ? [0.2, 1.3, B + 0.2] : flat ? [L * 0.2, 0.9, 0.8] : [0, 0.4, 1.05], cover1: W(car.banks[0], L * 0.55, Y0 + 1.45, car.banks[0] > 0 ? -0.5 : 0.5).toArray(), ...(inline ? {} : { cover2: W(car.banks[1], -L * 0.3, Y0 + 1.45, 0).toArray() }), pan: [L * 0.6, -1.1, 0.9], runners: inline ? [L * 0.2, Y0 + 0.56, -(HW + 0.7)] : itbMid(), ...(inline ? { plenum: [0.4, Y0 + 1.1, -(HW + 1.5)] } : {}), timingcover: W(car.banks[0], XC + E * 0.24, CY * 0.7, 0).toArray() }
  function itbMid() { const r = parts.find((p) => p.id === 'runners').box; return [L * 0.3, (r.min.y + r.max.y) / 2, r.max.z * 0.62] }
  for (const [id, v] of Object.entries(fix)) parts.find((p) => p.id === id).anchor.set(...v)
  const all = new THREE.Box3(); for (const p of parts) all.union(p.box)
  return kit.done({ lanes }, { frame: all })
}

