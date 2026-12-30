import { CARS } from './cars.js'

// A small, plausible engine-on-a-dyno model, shaped by each car's published figures. Educational, not engineering data.
// These follow whichever car is loaded (live bindings, updated by loadCar).
export let car = CARS.m4, map = car.maps[0]
export let FIRE = car.fire, IDLE = car.idle, REDLINE = map.limit, MAX_BOOST = map.boost
export function loadCar(id, m = 0) {
  if (id !== car.id) Object.assign(sim, { rpm: 0, theta: 0, load: 0, throttle: 0, pedal: 0, hold: 0, brake: 0, nos: false, bottle: 1, spray: 0, boost: 0, turbo: 0, heat: 0, torque: 0, kw: 0,
  fuel: true, advance: 0, lambda: 1, pulse: 0, rail: 0, cams: 0, direct: 1, high: false, second: 0,  phase: 'off', cut: 0, blowoff: 0 })
  car = CARS[id]; map = car.maps[m]; FIRE = car.fire; IDLE = car.idle; REDLINE = map.limit; MAX_BOOST = map.boost || 1
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v))

export function torqueAt(rpm) {
  for (let i = 1; i < map.curve.length; i++) {
    const [r1, t1] = map.curve[i], [r0, t0] = map.curve[i - 1]
    if (rpm <= r1) return lerp(t0, t1, (rpm - r0) / (r1 - r0))
  }
  return 0
}

export const sim = {
  rpm: 0, theta: 0, revs: 0, load: 0, throttle: 0,
  pedal: 0, hold: 0, // inputs: pedal is momentary, hold stays put
  nos: false, bottle: 1, spray: 0, // nitrous: button held, how full the bottle is, how hard it is spraying
  brake: 0, // dyno brake: holds this engine speed however much throttle is given
  boost: 0, turbo: 0, heat: 0, torque: 0, kw: 0,
  fuel: true, advance: 0, lambda: 1, pulse: 0, rail: 0, cams: 0, direct: 1, high: false, second: 0, // what the ECU is doing
  phase: 'off', crankFor: 0, cut: 0, blowoff: 0, onPhase: null, replay: null, script: null, // script: a recorded start-up the revs follow until it is over or you touch the throttle
}

/** With real sound the engine idles where the recorded car idled. */
export const setIdle = (rpm) => { IDLE = rpm || car.idle }
const setPhase = (p) => { sim.phase = p; sim.onPhase?.(p) }
export function toggleEngine() {
  sim.script = null
  if (sim.phase === 'off') { sim.crankFor = 0; setPhase('cranking') } else setPhase('off')
}
/** Throttle opening that settles at a given engine speed. */
export const throttleFor = (rpm) => clamp((rpm - IDLE) / (REDLINE + 60 - IDLE))

export const SHOT = 100, SHOT_FROM = 2500 // PS
function nitrous(s, dt, armed) {
  s.spray = lerp(s.spray, armed && s.cut <= 0 ? 1 : 0, 1 - Math.exp(-dt * 16)); if (s.spray < 0.004) s.spray = 0
  s.bottle = clamp(s.bottle + (armed ? -dt / 9 : s.nos ? 0 : dt / 12))
}

const PEAK = () => Math.max(...map.curve.map((p) => p[1]))
/** While an original clip plays, its measured engine speed drives everything else. */
function follow(s, dt, slow, paused) {
  s.spray = 0; s.nos = false
  const r = s.replay(), up = (r - s.rpm) / Math.max(dt, 0.004), k = 1 - Math.exp(-dt * 9), pull = up > -900 && r > IDLE * 1.5 ? clamp(0.55 + up / 5000, 0.35, 1) : 0
  s.rpm = r; s.cut = 0; s.throttle = lerp(s.throttle, pull, k); s.load = lerp(s.load, pull ? clamp(0.1 + pull) : 0.07, k); s.fuel = pull > 0 || r < IDLE + 650
  const goal = car.turbo ? 0.05 + 0.95 * smooth(1100, 2900, r) * pull : 0; s.turbo += (goal - s.turbo) * (1 - Math.exp(-dt * 2.4)); s.second = car.sequential ? s.turbo * smooth(car.sequential - 500, car.sequential + 200, r) : s.turbo
  s.boost = lerp(s.boost, car.turbo && pull ? MAX_BOOST * Math.pow(s.turbo, 1.25) : car.vacuum * (1 - pull), k); s.blowoff = 0
  s.torque = torqueAt(Math.min(r, REDLINE)) * clamp(s.load) * (car.turbo ? lerp(0.55, 1, clamp(s.boost / MAX_BOOST)) : 1)
  finish(s, dt, slow, paused, true, k)
}

export function step(dt, slow, paused) {
  const s = sim
  if (s.replay) return follow(s, dt, slow, paused)
  const want = s.nos ? 1 : Math.max(s.pedal, s.hold) // the nitrous button floors the throttle as well
  s.throttle = lerp(s.throttle, want, 1 - Math.exp(-dt * 14))
  const on = s.phase === 'running'

  // It only sprays at full throttle, above 2,500 rpm, with something left in the bottle: like a real window switch.
  nitrous(s, dt, on && s.nos && s.bottle > 0 && s.throttle > 0.85 && s.rpm > SHOT_FROM)

  if (s.phase === 'cranking') {
    s.crankFor += dt
    const c = s.script
    if (c) { const t = s.crankFor - c.crank; s.rpm = t < 0 ? lerp(s.rpm, 240, 1 - Math.exp(-dt * 12)) : c.rpm(t); if (t > Math.max(c.fires + 0.12, 0.2)) setPhase('running') } else s.rpm = lerp(s.rpm, 240 + 30 * Math.sin(s.crankFor * 26), 1 - Math.exp(-dt * 12))
    if (!c && s.crankFor > 0.85) { setPhase('running'); s.rpm = 900; s.flare = 0.5 }
  } else if (on && s.script && want < 0.03 && s.crankFor - s.script.crank < s.script.length) {
    s.crankFor += dt; s.rpm = s.script.rpm(s.crankFor - s.script.crank)
  } else if (on) {
    if (s.script) { s.script.stop(); s.script = null }
    s.flare = Math.max(0, (s.flare || 0) - dt)
    const free = lerp(IDLE, REDLINE + 60, s.throttle)
    const target = (s.brake && !s.pedal && !s.nos ? Math.min(free, s.brake) : Math.min(free, REDLINE + 60)) + (s.flare > 0 ? 900 * s.flare : 0)
    const gap = target - s.rpm
    const up = 1500 + car.revUp * s.throttle * (0.35 + 0.65 * (torqueAt(s.rpm) / PEAK())) * (1 + 0.9 * s.spray)
    s.cut = Math.max(0, s.cut - dt)
    if (s.rpm >= REDLINE) s.cut = 0.07 // the limiter drops fuel for a moment, then lets it back in
    const rate = s.cut > 0 ? -3800 : gap > 0 ? Math.min(up, gap * 7) : Math.max(-4300, gap * 4)
    s.rpm = Math.max(300, s.rpm + rate * dt + (Math.random() - 0.5) * 6)
  } else {
    s.rpm = Math.max(0, s.rpm - (500 + s.rpm * 1.6) * dt)
    if (s.rpm < 4) s.rpm = 0
  }

  // Lift off above a fast idle and the ECU shuts the injectors until the revs fall back.
  s.fuel = on && s.cut <= 0 && !(want < 0.02 && s.throttle < 0.05 && s.rpm > IDLE + 650 && !(s.flare > 0))
  const load = on ? clamp(0.06 + s.throttle * 1.05) * (s.fuel ? 1 : s.cut > 0 ? 0.3 : 0.1) : 0
  s.load = lerp(s.load, load, 1 - Math.exp(-dt * 18))
  const spool = smooth(1100, 2900, s.rpm) * smooth(0.08, 0.75, s.throttle)
  const goal = on && car.turbo ? 0.05 + 0.95 * spool : 0
  s.turbo += (goal - s.turbo) * (1 - Math.exp(-dt * (goal > s.turbo ? 2.6 : 1.3)))
  const before = s.boost
  const target = !on ? 0 : car.turbo && s.throttle > 0.06 ? MAX_BOOST * Math.pow(s.turbo, 1.25) * smooth(0.05, 0.6, s.throttle) + car.vacuum * (1 - smooth(0.02, 0.35, s.throttle)) : car.vacuum * (1 - smooth(0, 0.8, s.throttle))
  s.boost += (target - s.boost) * (1 - Math.exp(-dt * (target < s.boost ? 9 : 5)))
  if (car.turbo && before - s.boost > 0.02 && before > 0.45 * MAX_BOOST && want < 0.2) s.blowoff = 1
  s.blowoff = Math.max(0, s.blowoff - dt * 2.2)

  s.torque = on && !map.free ? torqueAt(s.rpm) * clamp(s.load) * (car.turbo ? lerp(0.55, 1, clamp(s.boost / MAX_BOOST)) : 1) : 0
  if (on && !map.free) s.torque += (s.spray * SHOT * 735.5 * 30) / (Math.PI * Math.max(SHOT_FROM, s.rpm)) // a fixed shot of power, so it shoves hardest low down
  finish(s, dt, slow, paused, on, 1 - Math.exp(-dt * 10))
}

function finish(s, dt, slow, paused, on, k) {
  s.kw = (s.torque * s.rpm * Math.PI) / 30000
  s.heat += (0.22 * s.spray + (on ? clamp(0.12 + s.load * (s.rpm / 6200)) : 0) - s.heat) * (1 - Math.exp(-dt * (on ? 0.55 : 0.25)))
  // ECU view: timing, mixture and injection that go with this speed and load.
  const e = car.ecu, x = Math.min(1.1, s.rpm / REDLINE)
  s.advance = lerp(s.advance, on ? 9 + 27 * smooth(0.08, 0.6, x) - s.load * (car.turbo ? 17 - 7 * x : 9 - 4 * x) - 4 * s.spray : 0, k) // timing comes back 4 degrees for a 100 shot
  s.lambda = lerp(s.lambda, s.load > 0.75 ? lerp(1, e.rich, smooth(0.75, 1, s.load)) - 0.05 * s.spray : 1, k)
  s.pulse = !on || !s.fuel ? 0 : 0.6 + s.load * (car.turbo ? 4.2 : 3.4)
  s.rail = lerp(s.rail, s.rpm > 100 ? e.rail * (0.28 + 0.72 * clamp(0.15 + s.load)) : 0, k)
  s.high = !!e.vtec && on && s.rpm > e.vtec - (s.high ? 250 : 0) && s.load > 0.35
  s.second = car.sequential ? s.turbo * smooth(car.sequential - 500, car.sequential + 200, s.rpm) : s.turbo
  if (e.vtec) s.cams = s.high ? 1 : 0; else if (e.seq) s.cams = s.second * 100; else s.cams = lerp(s.cams, on ? e.cam[1] * smooth(0.1, 0.45, x) * (1 - 0.45 * smooth(0.6, 1, x)) : 0, k * 0.5)
  s.direct = e.dual ? smooth(0.25, 0.6, s.load) : 1
  s.revs += (s.rpm / 60) * dt
  if (!paused) s.theta = (s.theta + (s.rpm * 6 * dt) / slow) % 720
}

/** Degrees into the four-stroke cycle for cylinder c (0..5); 0 is firing top dead centre. */
export const cycle = (c, theta = sim.theta) => (((theta - car.fireAt[c]) % 720) + 720) % 720
export const strokeOf = (d) => ['Power', 'Exhaust', 'Intake', 'Compression'][Math.floor(d / 180) % 4]
/** Wrist-pin height above the crank axis. */
export const pinY = (deg) => {
  const a = (deg * Math.PI) / 180, s = car.throw * Math.sin(a)
  return car.throw * Math.cos(a) + Math.sqrt(car.rod * car.rod - s * s)
}
const LIFT = { intake: 470, exhaust: 250 }
/** Valve lift 0..1. */
export const lift = (d, kind) => {
  let x = Math.abs(d - LIFT[kind]); x = Math.min(x, 720 - x)
  return x < 122 ? (0.5 + 0.5 * Math.cos((x / 122) * Math.PI)) * (car.ecu.vtec && !sim.high ? 0.68 : 1) : 0
}
export const LOBE = LIFT

/** Cylinder pressure in bar, from volume, manifold pressure and a quick burn after top dead centre. */
export function pressure(d) {
  const CR = car.cr, full = car.rod + car.throw, swept = 2 * car.throw
  const vol = (x) => (full - pinY(x)) / swept + 1 / (CR - 1)
  const vb = 1 + 1 / (CR - 1), man = 1 + Math.max(-0.4, sim.boost)
  if (d >= 160 && d < 360) return 1 + 1.6 * sim.load * Math.max(0, 1 - (d - 160) / 90)
  if (d >= 360 && d < 540) return man
  const cut = sim.fuel ? 1 : 0, base = man * Math.pow(vb / vol(d), 1.32)
  const burn = d < 180 ? 1 - Math.exp(-5 * Math.pow(clamp((d + 6) / 42), 2.6)) : 0
  return base + burn * cut * sim.load * man * (car.turbo ? 34 : 38) * Math.pow(vol(12) / vol(d), 1.28)
}
export const flame = (d) => (sim.phase === 'running' && sim.fuel && d < 130 ? Math.pow(1 - d / 130, 1.6) * Math.min(1, d / 6 + 0.3) * (0.45 + 0.55 * sim.load) : 0)
