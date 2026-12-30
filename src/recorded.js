import { sim, car, REDLINE } from './sim.js'

/*
 * Plays the real thing. Each car's recording comes with a map of how fast that engine was turning at every instant.
 * To sound like the engine is at 5,200 rpm now, short slices are taken from the moments it really was near 5,200,
 * on or off the throttle, stretched the last few per cent, and lapped over each other where the waves line up.
 */
const MAPS = import.meta.glob('./sounds/*.json', { eager: true, import: 'default' })
/** Some clips have no idle in them; the synthesiser fills in below what was recorded. */
export const recordingOf = (id) => MAPS[`./sounds/${id}.json`]
const FOLDERS = ['./audio/', '../audio/']
const cache = new Map()

/** Fetch and decode one car's recording. Resolves to null where there is none, or it cannot be loaded (such as from a file:// page). */
export function loadRecording(ctx, id) {
  if (!cache.has(id)) cache.set(id, (async () => {
    const map = recordingOf(id); if (!map) return null
    for (const f of FOLDERS) try {
      const r = await fetch(`${f}${id}.mp3`); if (!r.ok) continue
      const buffer = await ctx.decodeAudioData(await r.arrayBuffer()); if (buffer.duration < map.dur * 0.9) continue
      return prepare(buffer, map)
    } catch { /* try the next place */ }
    return null
  })())
  return cache.get(id)
}

const STEP = 4 // the wave matcher works on a thinned copy
function prepare(buffer, map) {
  const a = buffer.getChannelData(0), b = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : a, thin = new Float32Array(Math.floor(a.length / STEP))
  for (let i = 0; i < thin.length; i++) { let s = 0; for (let k = 0; k < STEP; k++) s += a[i * STEP + k] + b[i * STEP + k]; thin[i] = s }
  const n = map.rpm.length, rpm = Float32Array.from(map.rpm, (v) => v * 10), gain = Float32Array.from(map.gain, (v) => v / 100)
  // How long the recording runs on from each frame before the next cut or unusable patch.
  const left = new Int16Array(n); for (let i = n - 2; i >= 0; i--) left[i] = map.cls[i] === 'x' ? 0 : left[i + 1] + 1
  let lo = 1e9; for (let i = 0; i < n; i++) if (left[i] > 8) lo = Math.min(lo, rpm[i])
  return { buffer, map, thin, rate: buffer.sampleRate / STEP, rpm, gain, left, cls: map.cls, hop: map.hop, used: new Float64Array(n).fill(-10), lo }
}
const at = (r, arr, t) => { const f = Math.max(0, Math.min(arr.length - 1.001, t / r.hop)), i = Math.floor(f); return arr[i] + (arr[i + 1] - arr[i]) * (f - i) }

const LEN = 0.17, LAP = 0.045
/** A short extra sound that sits beside the page's recordings. */
export async function loadSample(ctx, name) {
  for (const f of FOLDERS) try { const r = await fetch(`${f}${name}.mp3`); if (r.ok) return await ctx.decodeAudioData(await r.arrayBuffer()) } catch { /* try the next place */ }
  return null
}

export function makePlayer(ctx, out) {
  let rec = null, covers = true, next = 0, prev = null, lastRpm = 0, slope = 0, live = []
  const level = ctx.createGain(); level.gain.value = 0; level.connect(out)

  /** Pick the slice that best matches this speed and throttle, leaning towards simply carrying on. */
  function choose(rpm, now) {
    const { rpm: R, left, cls, used, hop } = rec, idle = rpm < Math.max(car.idle * 1.3, rec.lo * 1.25), want = sim.load > 0.3 ? 'u' : idle ? 'i' : 'd', need = Math.ceil((LEN + LAP) / hop) + 3, ln = Math.log(Math.max(rpm, rec.lo * 0.8))
    let best = -1, score = 1e9
    for (let i = 0; i < R.length - need; i++) {
      if (left[i] < need) continue
      const mid = Math.log(R[i + (need >> 1)]), off = Math.abs(mid - ln)
      let c = off * 6 + (cls[i] === want ? 0 : want === 'i' ? 0.5 : cls[i] === 'i' ? 0.9 : 0.55)
      if (prev && Math.abs(i - prev.to) <= 1) c -= off < 0.12 ? 0.35 : 0.1
      else { const since = now - used[i]; if (since < 1.5) c += 0.3 * (1.5 - since) }
      if (c < score) { score = c; best = i }
    }
    return best
  }
  /** Slide the start of the next slice to where its wave best continues the one that is ending. */
  function line(i, rate) {
    if (!prev) return i * rec.hop
    const { thin, rate: sr } = rec, n = Math.floor(LAP * sr), a = Math.floor(prev.tail * sr), base = Math.floor(i * rec.hop * sr), reach = Math.floor(Math.min(0.05, 60 / Math.max(700, rec.rpm[i])) * sr), sa = prev.rate, sb = rate
    let top = -1e9, shift = 0
    for (let pass = 0, from = -reach, to = reach, step = 3; pass < 2; pass++, from = shift - 3, to = shift + 3, step = 1) for (let d = from; d <= to; d += step) {
      let x = 0, e = 1e-6; const b0 = base + d; if (b0 < 0) continue
      for (let k = 0; k < n; k += 3) { const p = thin[(a + k * sa) | 0] || 0, q = thin[(b0 + k * sb) | 0] || 0; x += p * q; e += q * q }
      const s = x / Math.sqrt(e); if (s > top) { top = s; shift = d }
    }
    return Math.max(0, (base + shift) / sr)
  }
  function slice(when, rpmNow) {
    const i = choose(rpmNow, when); if (i < 0) return
    const r0 = at(rec, rec.rpm, i * rec.hop + LEN / 2), start = line(i, rpmNow / r0), src = ctx.createBufferSource(), g = ctx.createGain(), len = LEN + LAP, P = 7, rates = new Float32Array(P), gains = new Float32Array(16)
    src.buffer = rec.buffer
    let pos = start
    for (let k = 0; k < P; k++) { const t = (k / (P - 1)) * len, r = Math.max(rec.lo * 0.75, rpmNow + slope * t); rates[k] = Math.min(2.2, Math.max(0.45, r / at(rec, rec.rpm, pos))); pos += rates[k] * (len / (P - 1)) }
    const lv = at(rec, rec.gain, start + LEN / 2)
    for (let k = 0; k < 16; k++) { const t = (k / 15) * len; gains[k] = lv * (t < LAP ? 0.5 - 0.5 * Math.cos((t / LAP) * Math.PI) : t > LEN ? 0.5 + 0.5 * Math.cos(((t - LEN) / LAP) * Math.PI) : 1) }
    src.playbackRate.setValueCurveAtTime(rates, when, len); g.gain.setValueCurveAtTime(gains, when, len)
    src.connect(g); g.connect(level); src.start(when, start); src.stop(when + len + 0.02); live.push(src); src.onended = () => { live = live.filter((s) => s !== src); g.disconnect() }
    const mean = rates.reduce((a, b) => a + b) / P, tail = start + LEN * mean, to = Math.round(tail / rec.hop)
    for (let k = i; k < Math.min(to, rec.used.length); k++) rec.used[k] = when
    prev = { tail, rate: rates[P - 1], to }
  }
  return {
    set(r) { if (r !== rec) { rec = r; prev = null; next = 0 } },
    get ready() { return !!rec },
    get covers() { return covers },
    get slices() { return live.length },
    /** Call every frame. Queues slices a little ahead of time. */
    run(dt, on) {
      if (rec) covers = !!rec.map.idle || sim.rpm > rec.lo * (covers ? 0.62 : 0.7)
      const now = ctx.currentTime, turning = rec && covers && sim.rpm > rec.lo * 0.5 && sim.phase !== 'cranking' && !sim.script
      slope += ((sim.rpm - lastRpm) / Math.max(dt, 0.004) - slope) * 0.35; lastRpm = sim.rpm
      const push = sim.phase === 'running' ? (0.42 + 0.58 * sim.load) * (sim.cut > 0 ? 0.5 : 1) : Math.min(0.4, sim.rpm / 2500)
      level.gain.setTargetAtTime(on && turning ? push * (0.8 + 0.4 * (sim.rpm / REDLINE)) * 3 : 0, now, 0.03)
      if (!on || !turning) { prev = null; next = 0; return }
      if (next < now + 0.01) { next = now + 0.02; prev = null }
      const ahead = Math.min(0.7, Math.max(0.12, dt * 2.6)) // further ahead when frames come slowly
      while (next < now + ahead) { slice(next, Math.max(rec.lo * 0.75, sim.rpm + slope * (next - now))); next += LEN }
    },
    hush() { for (const s of live) try { s.stop() } catch { /* already over */ } live = []; prev = null; next = 0; level.gain.setTargetAtTime(0, ctx.currentTime, 0.01) },
  }
}

/** The car's own start-up, if its recording has one. Returns a script for the simulation to follow. */
export function playStart(ctx, rec, out) {
  if (!rec?.map.start) return null
  const [a, b, fires, crank] = rec.map.start, src = ctx.createBufferSource(), g = ctx.createGain(), t0 = ctx.currentTime + 0.03 + crank, lv = Math.min(3, at(rec, rec.gain, b - 0.1) * 1.3)
  src.buffer = rec.buffer; g.gain.setValueAtTime(lv, t0); g.gain.setValueAtTime(lv, t0 + b - a - 0.18); g.gain.linearRampToValueAtTime(0, t0 + b - a); src.connect(g); g.connect(out); src.start(t0, a, b - a)
  return { crank, fires, length: b - a - 0.18, rpm: (t) => at(rec, rec.rpm, a + Math.max(0, t)), stop() { try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); src.stop(ctx.currentTime + 0.2) } catch { /* already over */ } } }
}

/** The untouched clip. The engine on screen follows the revs measured from it. */
export function playOriginal(ctx, rec, out, done) {
  const [a, b] = rec.map.clip, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = rec.buffer; g.gain.value = 0.85; src.connect(g); g.connect(out)
  const t0 = ctx.currentTime + 0.05; src.start(t0, a, b - a); src.onended = () => done()
  return { stop() { try { src.stop() } catch { /* already over */ } }, length: b - a, time: () => Math.max(0, Math.min(b - a, ctx.currentTime - t0)), rpm() { return at(rec, rec.rpm, a + this.time()) } }
}
