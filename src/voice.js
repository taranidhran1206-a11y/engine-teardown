/*
 * The engine note. Each car's voice was measured from recordings of the real thing (tools/sound/voice.py): how strong every
 * half-order of crank speed is, on and off the throttle, how its exhaust colours the sound by frequency, and how rough it is.
 * From those numbers this file builds seamless loops at a ladder of engine speeds. No recorded audio is played, so there is
 * nothing to cut up. Every loop starts at the same crank angle, so neighbours can be faded into each other without a join.
 */
// Pipes and mufflers spread each pulse out: how far, as a share of the gap between firings. Set so that it is as spiky as the recordings.
const SMEAR = 0.55
const N = 65536, EDGE0 = 35, EDGE1 = 11000

function fft(re, im, inverse) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, a = ((inverse ? 2 : -2) * Math.PI) / len, wr = new Float64Array(h), wi = new Float64Array(h)
    for (let k = 0; k < h; k++) { wr[k] = Math.cos(a * k); wi[k] = Math.sin(a * k) }
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * wr[k] - im[q] * wi[k], y = re[q] * wi[k] + im[q] * wr[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y }
  }
}
/** The same engine every time: random numbers from a fixed seed. */
export function dice(seed) { let a = seed >>> 0; const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; return { u, n: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(6.283185 * u()) } }

const db = (v) => Math.pow(10, v / 20)
const colour = (col, f) => { const p = Math.max(0, Math.min(col.length - 1.001, (Math.log(f / EDGE0) / Math.log(EDGE1 / EDGE0)) * (col.length - 1))), i = p | 0; return col[i] + (col[i + 1] - col[i]) * (p - i) }
const BANDS = [115, 315, 775, 1730, 3535]
const clean = (hnr, f) => { let i = 0; while (i < 3 && f > BANDS[i + 1]) i++; const q = Math.max(0, Math.min(1, Math.log(f / BANDS[i]) / Math.log(BANDS[i + 1] / BANDS[i]))); return hnr[i] + (hnr[i + 1] - hnr[i]) * q }
/** Roughly how loud the ear finds each frequency. */
const ear = (f) => { const q = f * f; return (148840000 * q * q) / ((q + 424.36) * Math.sqrt((q + 11599.29) * (q + 544496.41)) * (q + 148840000)) }

/** Strength of a half-order (index m = 2 x order), carried on past the 30 orders that were measured. */
function ladder(list, fire) {
  const tail = { f: 0, fn: 0, o: 0, on: 0 }; for (let m = 40; m <= 60; m++) if (m % fire === 0) { tail.f += list[m - 1]; tail.fn++ } else { tail.o += list[m - 1]; tail.on++ }
  const F = tail.f / tail.fn, O = tail.o / tail.on
  return (m) => { if (m <= 60) return list[m - 1]; const past = Math.log2(m / 50), gap = (F - O) * Math.exp(-past); return O + (m % fire === 0 ? gap : 0) - 7.5 * past }
}

/**
 * One loop. `v` is the car's measured voice, `fireAt` the crank angles its cylinders fire at.
 * Returns two channels, the sample rate to play them at, and how many engine cycles they hold.
 */
export function renderLoop(v, fireAt, rpm, on, seed = 1, smear = SMEAR) {
  const cyl = fireAt.length, cyc = 120 / rpm, C = 2 ** Math.max(3, Math.round(Math.log2(2.6 / cyc))), rate = N / (C * cyc), rnd = dice(seed * 7919 + Math.round(rpm) * 2 + (on ? 1 : 0)), own = dice(seed)
  const level = ladder(on ? v.on : v.off, cyl), top = Math.min(9500, rate * 0.42)
  // One clean engine cycle. Timing between the harmonics comes from real pulses: a sharp rise as each exhaust valve opens, then a decay.
  const T = 16384, re = new Float64Array(T), im = new Float64Array(T), w = fireAt.map(() => 1 + 0.1 * own.n()), late = fireAt.map(() => 2.2 * own.n())
  // The spread is fixed in crank angle, not time, so that every loop has the same wave shape and neighbours fade without cancelling.
  const lag = Array.from({ length: 24 }, () => own.n()), spread = (m) => { const p = Math.min(22.99, 2.6 * Math.log2(1 + m / cyl)), i = p | 0, q = p - i; return (lag[i] * (1 - q) + lag[i + 1] * q) * Math.min(1, m / cyl) }
  let loud = 0, turn = 0
  for (let m = 1; m < T / 2; m++) {
    const f = m / cyc; if (f > top) break
    let a = 0, b = 0; for (let c = 0; c < cyl; c++) { const p = (-2 * Math.PI * m * (fireAt[c] + late[c])) / 720; a += w[c] * Math.cos(p); b += w[c] * Math.sin(p) }
    const fade = f > top * 0.75 ? Math.cos(((f / top - 0.75) / 0.25) * Math.PI / 2) : 1
    const mag = db(level(m) + colour(v.col, f)) * fade, ph = Math.atan2(b, a) - 2 * Math.atan(m / (2.2 * cyl)) - (turn += (2 * Math.PI * smear * spread(m)) / cyl)
    re[m] = mag * Math.cos(ph); im[m] = mag * Math.sin(ph); re[T - m] = re[m]; im[T - m] = -im[m]; loud += mag * mag * (ear(f) ** 2 + 0.05)
  }
  fft(re, im, true)
  // No two firings are the same: strength and timing wander a little, most of all at idle and on the overrun.
  const slow = Math.max(0, 1 - rpm / 2600), dA = (on ? 0.05 : 0.085) + 0.07 * slow, dT = ((on ? 0.35 : 0.7) + 1.3 * slow) / 720, E = C * cyl, amp = new Float64Array(E), off = new Float64Array(E), order = fireAt.map((_, i) => i).sort((p, q) => fireAt[p] - fireAt[q]), marks = order.map((i) => fireAt[i] / 720)
  let run = 0; for (let k = 0; k < E * 2; k++) { run = run * 0.55 + rnd.n() * 0.835; amp[k % E] = 1 + dA * Math.max(-2.2, Math.min(2.2, run)); off[k % E] = dT * Math.max(-2, Math.min(2, rnd.n())) }
  const L = new Float32Array(N), R = new Float32Array(N), gate = new Float32Array(N)
  for (let i = 0, k = 0; i < N; i++) {
    const p = (i / N) * C, c = Math.floor(p), x = p - c; if (i === 0 || x < marks[0]) k = 0
    let j = cyl - 1, cc = c - 1; for (let q = 0; q < cyl; q++) if (marks[q] <= x) { j = q; cc = c }
    const here = ((cc + C) % C) * cyl + j, nextAt = j + 1 < cyl ? cc + marks[j + 1] : cc + 1 + marks[0], from = cc + marks[j], u = (p - from) / (nextAt - from), s = u * u * (3 - 2 * u), nx = (here + 1) % E
    const A = amp[here] + (amp[nx] - amp[here]) * s, D = off[here] + (off[nx] - off[here]) * s
    let y = ((x + D) % 1 + 1) % 1 * T; const y0 = y | 0; y -= y0; const z = re[y0 & (T - 1)] * (1 - y) + re[(y0 + 1) & (T - 1)] * y
    L[i] = R[i] = z * A; gate[i] = A * (0.62 + 0.9 * Math.exp(-u * 3.2) * Math.min(1, u * 14))
  }
  // Gas rushing through: noise as strong as was measured between the harmonics, breathing with each firing.
  const nr = new Float64Array(N), ni = new Float64Array(N), base = C, per = 2 * C / 8 // the measurement had bins an eighth of an order wide
  for (let b = 1; b < N / 2; b++) {
    const f = (b * rate) / N; if (f > top) break; if (f < 45) continue
    const m = b / base, lo = Math.max(cyl, Math.floor(m / cyl) * cyl), q = Math.min(1, Math.max(0, m / cyl - lo / cyl)), h = level(lo) * (1 - q) + level(lo + cyl) * q
    const a = db(h + colour(v.col, f) - clean(v.hnr, f) - (on ? 2.5 : 4) - 6 * slow) / Math.sqrt(Math.max(1, per)) * (f > top * 0.75 ? Math.cos(((f / top - 0.75) / 0.25) * Math.PI / 2) : 1), g1 = rnd.n() * a, g2 = rnd.n() * a, g3 = rnd.n() * a, g4 = rnd.n() * a
    // Two independent real signals in one transform: left in the real part, right in the imaginary.
    nr[b] = g1 - g4; ni[b] = g2 + g3; nr[N - b] = g1 + g4; ni[N - b] = -g2 + g3; loud += 2 * (a * ear(f)) ** 2
  }
  fft(nr, ni, true)
  const g = 0.16 / Math.sqrt(loud * 2)
  for (let i = 0; i < N; i++) { L[i] = (L[i] + nr[i] * gate[i]) * g; R[i] = (R[i] + ni[i] * gate[i]) * g }
  return { L, R, rate, cycles: C, rpm }
}

/** The engine speeds that get a loop: close together, so none is ever stretched far. */
export function rungs(idle, limit) { const lo = Math.min(700, idle * 0.85), hi = limit * 1.02, n = Math.ceil(Math.log(hi / lo) / Math.log(1.24)); return Array.from({ length: n + 1 }, (_, i) => lo * Math.pow(hi / lo, i / n)) }
/** How much of each rung to hear at this engine speed. */
export function weights(list, rpm) { const w = new Array(list.length).fill(0); let i = 0; while (i < list.length - 2 && rpm > list[i + 1]) i++; const q = Math.max(0, Math.min(1, Math.log(rpm / list[i]) / Math.log(list[i + 1] / list[i]))), s = q * q * (3 - 2 * q); w[i] = 1 - s; w[i + 1] = s; return w }
/** Loudness against speed and load: quiet at idle, and it opens up. */
export const swell = (rpm, limit, load) => (0.5 + 0.5 * Math.pow(Math.min(1.05, rpm / limit), 0.9)) * (0.58 + 0.42 * load)
