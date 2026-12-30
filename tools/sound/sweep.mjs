// Play the new voice along a list of engine speeds and write it as raw audio. usage: sweep.mjs <car> <track.json {dt,rpm[],load[]}> <out.pcm>
import fs from 'node:fs'; import { renderLoop, rungs, weights, swell } from '../../src/voice.js'; import { CARS } from '../../src/cars.js'
const V = JSON.parse(fs.readFileSync(new URL('../../src/voices.json', import.meta.url))), [, , id, tr, out, mode] = process.argv, car = CARS[id], t = JSON.parse(fs.readFileSync(tr)), SR = 44100, lim = car.maps[0].limit, list = rungs(car.idle, lim), t0 = Date.now()
const L = [true, false].map((on) => list.map((r) => renderLoop(V[id], car.fireAt, r, on, 5, process.env.SMEAR ? +process.env.SMEAR : undefined))); const ms = Date.now() - t0
const n = Math.floor(t.rpm.length * t.dt * SR), y = new Float32Array(n); let ph = 0
for (let i = 0; i < n; i++) { const p = i / SR / t.dt, k = Math.min(t.rpm.length - 2, p | 0), q = p - k, r = t.rpm[k] + (t.rpm[k + 1] - t.rpm[k]) * q, ld = t.load[k] + (t.load[k + 1] - t.load[k]) * q; ph += r / 120 / SR
  const w = weights(list, r); let s = 0; for (let j = 0; j < list.length; j++) if (w[j]) for (let o = 0; o < 2; o++) { const g = w[j] * (o ? 1 - ld : ld); if (!g) continue; const l = L[o][j], x = ((ph / l.cycles) % 1) * 65536, a = x | 0; s += g * (l.L[a] + (l.L[(a + 1) & 65535] - l.L[a]) * (x - a)) }
  y[i] = s * swell(r, lim, ld) }
fs.writeFileSync(out, Buffer.from(y.buffer)); let pk = 0, e = 0; for (const v of y) { pk = Math.max(pk, Math.abs(v)); e += v * v } console.log(id, list.length * 2, 'loops in', ms, 'ms, peak', pk.toFixed(2), 'rms', Math.sqrt(e / n).toFixed(3))
