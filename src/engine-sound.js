import { sim, car, REDLINE } from './sim.js'
import { dice, renderLoop, rungs, swell, weights } from './voice.js'
import VOICES from './voices.json'
import Maker from './voice.worker.js?worker&inline'

/* Plays the loops built in voice.js, and adds what happens around the engine: starter, turbo, pops, limiter, open air. */
const seedOf = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
let set = null, worker

/** Start building this car's loops, off the main thread where the browser allows it. Safe to call before any sound is allowed. */
export function prepareVoice() {
  if (set?.id === car.id) return set
  const list = rungs(car.idle, car.maps[0].limit), mine = set = { id: car.id, list, loops: { on: [], off: [] }, left: list.length * 2 }
  // Idle first, because that is what you hear first; then upwards.
  const jobs = list.flatMap((rpm, i) => [{ rpm, i, on: false }, { rpm, i, on: true }]), data = { voice: VOICES[car.id], fireAt: car.fireAt, seed: seedOf(car.id), key: car.id, jobs }
  const take = (o) => { if (o.key && o.key !== mine.id) return; mine.loops[o.on ? 'on' : 'off'][o.i] = o; mine.left-- }
  const byHand = () => { if (set !== mine) return; const j = jobs.find((q) => !mine.loops[q.on ? 'on' : 'off'][q.i]); if (!j) return; take({ ...renderLoop(data.voice, data.fireAt, j.rpm, j.on, data.seed), on: j.on, i: j.i }); setTimeout(byHand, 12) }
  worker?.terminate(); worker = null
  try { const w = worker = new Maker(); w.onmessage = (e) => { take(e.data); if (!mine.left) { w.terminate(); if (worker === w) worker = null } }; w.onerror = (e) => { e.preventDefault?.(); w.terminate(); if (worker === w) { worker = null; byHand() } }; w.postMessage(data) } catch { byHand() }
  return mine
}

export function makeEngine(ctx, out) {
  const rate = ctx.sampleRate, gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g }, filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b }
  const make = (secs, fill, ch = 1) => { const b = ctx.createBuffer(ch, Math.round(secs * rate), rate); for (let c = 0; c < ch; c++) fill(b.getChannelData(c), c); return b }, rnd = dice(11)
  // engine -> bite -> brightness -> exhaust note -> open air -> limiter
  const limit = ctx.createDynamicsCompressor(); Object.assign(limit.threshold, { value: -7 }); limit.knee.value = 8; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.14
  // The last stage rounds off anything still too tall, so it can never clip.
  const round = ctx.createWaveShaper(), trim = gain(0.4, round), top = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); top[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)) }
  round.curve = top; round.connect(out); limit.connect(trim); const master = gain(0, limit)
  const air = ctx.createConvolver(), wet = gain(0.2, master); air.normalize = true
  air.buffer = make(0.42, (d, c) => { for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = (rnd.u() * 2 - 1) * Math.exp(-t * 15) * Math.min(1, t * 60) * 0.35 } for (const [ms, a] of [[7.1, 0.9], [11.7, -0.55], [19.3, 0.5], [31.9, -0.32], [47.3, 0.24]]) d[Math.round((ms + c * 1.3) * rate / 1000)] += a; let y = 0; for (let i = 0; i < d.length; i++) d[i] = y += (d[i] - y) * 0.42 }, 2)
  air.connect(wet)
  const shelf = filter('highshelf', 1100, 0.7), floor = filter('highpass', 42, 0.6, shelf), tone = filter('lowpass', 6000, 0.4, floor), bite = ctx.createWaveShaper(), push = gain(1, bite); shelf.connect(master); shelf.connect(air); shelf.gain.value = 0
  const curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2; curve[i] = Math.tanh(x + 0.08 * x * x) } // a touch uneven, as real pressure waves are
  bite.curve = curve; bite.oversample = '2x'; bite.connect(tone); const mix = gain(1, push), half = gain(0.5); mix.disconnect(); mix.connect(half); half.connect(push)

  const hush = make(2, (d) => { for (let i = 0; i < d.length; i++) d[i] = rnd.u() * 2 - 1 }), loop = (buffer, to) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); s.start(); return s }
  const rushG = gain(0, master), rush = filter('bandpass', 1200, 0.7, rushG), whineG = gain(0, master), whine = filter('bandpass', 4000, 38, whineG); loop(hush, rush); loop(hush, whine)
  // Starter motor: gear whine that sags every time a cylinder comes up on compression.
  const crankG = gain(0, master), crankT = filter('lowpass', 3400, 0.5, crankG); let crank = null
  const motor = (beats) => make(1, (d) => { let p = 0, n = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, b = (t * beats) % 1, load = Math.exp(-((b - 0.5) ** 2) * 26); p += (Math.round(505) * (1 - 0.055 * (load - 0.33))) / rate; const a = 2 * Math.PI * p; n += ((rnd.u() * 2 - 1) - n) * 0.35; const fade = Math.min(1, i / 400, (d.length - i) / 400); d[i] = fade * ((0.55 + 0.45 * load) * (0.3 * Math.sin(a) + 0.2 * Math.sin(2 * a + 1) + 0.13 * Math.sin(3 * a + 2) + 0.07 * Math.sin(5 * a)) + 0.25 * n * (0.4 + load) + 0.42 * load * Math.sin(2 * Math.PI * 68 * t)) } })
  // Unburnt fuel lighting in the pipe.
  const pops = Array.from({ length: 6 }, (_, k) => make(0.16, (d) => { const f = 95 + 22 * k; let n = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; n += ((rnd.u() * 2 - 1) - n) * 0.5; d[i] = (n * 1.5 * Math.exp(-t * (75 + 9 * k)) + 0.8 * Math.sin(2 * Math.PI * f * t * (1 - t * 1.6)) * Math.exp(-t * 38)) * Math.min(1, t * 2500) } }))
  const pop = (level, when = 0) => { const s = ctx.createBufferSource(), g = gain(level, master), a = gain(0.6, air); s.buffer = pops[(rnd.u() * 6) | 0]; s.playbackRate.value = 0.75 + 0.6 * rnd.u(); s.connect(g); g.connect(a); s.start(ctx.currentTime + when); s.onended = () => { g.disconnect(); a.disconnect() } }

  let playing = null, live = [], wander = 0, was = 0, heat = 0, wait = 0, cutting = false, stage = 'off'
  /** Swap in a finished set of loops. They all start at the same crank angle and stay in step from then on. */
  function load(s) {
    for (const l of live) { l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); l.src.stop(ctx.currentTime + 0.15) } live = []; playing = s.id
    const t0 = ctx.currentTime + 0.05, rpm = Math.max(200, sim.rpm)
    for (const kind of ['on', 'off']) s.list.forEach((r, i) => {
      const o = s.loops[kind][i], b = ctx.createBuffer(2, o.L.length, Math.round(o.rate)); b.copyToChannel(o.L, 0); b.copyToChannel(o.R, 1)
      const src = ctx.createBufferSource(), g = gain(0, mix), trim = o.rate / Math.round(o.rate); src.buffer = b; src.loop = true; src.connect(g); src.playbackRate.value = (rpm / r) * trim; src.start(t0); live.push({ src, g, r, i, kind, trim })
    })
    crank?.stop(); crank = loop(motor(Math.max(6, car.fireAt.length * 2)), crankT)
  }
  return {
    get ready() { return playing === car.id },
    run(on, sport, dt) {
      const s = prepareVoice(); if (!s.left && playing !== s.id) load(s)
      const now = ctx.currentTime, to = (p, v, k = 0.025) => p.setTargetAtTime(v, now, k), { load: l, phase, turbo, blowoff, cut } = sim, ready = playing === car.id, turning = phase !== 'cranking' && sim.rpm > 60
      to(master.gain, on && ready ? (sport ? 1.15 : 1) : 0, 0.03); if (!ready) return
      wander += (-wander * 1.8 + (rnd.u() - 0.5) * 9) * Math.min(dt, 0.05); const calm = Math.max(0, 1 - sim.rpm / 3000), rpm = Math.max(90, sim.rpm) * (1 + wander * (0.0025 + 0.008 * calm)), w = weights(s.list, rpm), pull = phase === 'running' ? Math.min(1, Math.max(0, (l - 0.08) / 0.75)) : 0
      for (const v of live) { to(v.src.playbackRate, (rpm / v.r) * v.trim, 0.02); to(v.g.gain, w[v.i] * (v.kind === 'on' ? pull : 1 - pull), 0.018) }
      const x = Math.min(1, sim.rpm / REDLINE), level = phase === 'running' ? swell(rpm, REDLINE, pull) * (cut > 0 ? 0.4 : 1) : turning ? 0.26 * Math.min(1, sim.rpm / 900) : 0
      to(trim.gain, sport ? 0.42 : 0.45)
      to(half.gain, 0.5 * level * (sport ? 1.35 : 1), cut > 0 ? 0.006 : 0.02); to(push.gain, sport ? 1.7 : 1.05)
      to(tone.frequency, phase === 'running' ? 2600 + (sport ? 11000 : 8500) * (0.25 * x + 0.75 * pull * (0.45 + 0.55 * x)) + 900 : 700, 0.05); to(shelf.gain, sport ? 4.5 : 0)
      to(rush.frequency, blowoff > 0.05 ? 1500 + 1500 * blowoff : 900 + 2600 * turbo, 0.05); to(rushG.gain, car.turbo ? 0.05 * turbo * pull + 0.3 * blowoff * blowoff : 0.05 * pull * x * x, 0.03)
      to(whine.frequency, 1700 + 6200 * turbo, 0.05); to(whineG.gain, car.turbo ? 0.55 * turbo * turbo * (0.25 + 0.75 * pull) : 0, 0.05)
      to(crankG.gain, phase === 'cranking' ? 0.5 : 0, phase === 'cranking' ? 0.012 : 0.035)
      if (on) {
        if (phase === 'cranking' && stage !== 'cranking') pop(0.25) // the starter gear clunks into place
        if (phase === 'running' && stage === 'cranking') { pop(0.4, 0.01); pop(0.22, 0.09) }
        if (was - pull > 0.03 && x > 0.5) heat = Math.min(1, heat + (was - pull) * 1.4 * x) // lifted off at speed: hot pipes and a breath of fuel
        if (pull > 0.4 || x < 0.3 || phase !== 'running') heat = 0
        heat *= Math.exp(-dt * 1.5); wait -= dt; if (heat > 0.12 && wait < 0) { wait = (0.03 + 0.16 * rnd.u() * rnd.u()) / (sport ? 1 : 0.45); pop(heat * (0.25 + 0.75 * rnd.u()) * (sport ? 0.62 : car.turbo ? 0.26 : 0.16)) }
        if (cut > 0 && !cutting) pop((sport ? 0.42 : 0.16) * (0.6 + 0.4 * rnd.u()), 0.02)
      }
      cutting = cut > 0; was += (pull - was) * (1 - Math.exp(-dt * 14)); stage = phase
    },
  }
}
