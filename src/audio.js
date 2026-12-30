import { sim, car, REDLINE, setIdle } from './sim.js'
import { loadRecording, loadSample, makePlayer, playOriginal, playStart } from './recorded.js'

// The engine note is synthesised: layers of one repeated 720-degree cycle, crossfaded by speed.
let ctx, master, layers = [], hiss, hissGain, whistle, whistleGain, starter, starterGain, body
let REF = [], drive, tuned = null

function cycleBuffer(rpm) {
  const rate = ctx.sampleRate, cycles = 8, len = Math.round((120 / rpm) * rate), n = len * cycles
  const buf = ctx.createBuffer(1, n, rate), out = buf.getChannelData(0), { f: F, drive: edge } = car.tone
  const bright = (rpm / car.maps[0].limit) * edge, N = car.fire.length
  // Pulses land exactly where this engine fires, so the V10's uneven gaps are heard, not faked.
  // Two banks with slightly unequal pipes add the rasp.
  for (let k = 0; k < cycles; k++) for (let f = 0; f < N; f++) {
    const start = Math.round((k + car.fireAt[car.fire[f] - 1] / 720) * len) + (f % 2 ? Math.round(rate * 0.00035) : 0)
    const amp = (f % 2 ? 0.86 : 1) * (0.94 + Math.random() * 0.12)
    const tail = Math.round(rate * 0.034)
    for (let i = 0; i < tail; i++) {
      const t = i / rate, at = (start + i) % n
      const env = Math.min(1, t / 0.0007)
      out[at] += amp * env * (
        1.0 * Math.sin(2 * Math.PI * F[0] * t) * Math.exp(-t * 95) +
        0.75 * Math.sin(2 * Math.PI * F[1] * t + 0.4) * Math.exp(-t * 130) +
        (0.35 + 0.35 * bright) * Math.sin(2 * Math.PI * F[2] * t) * Math.exp(-t * 190) +
        (0.12 + 0.4 * bright) * Math.sin(2 * Math.PI * F[3] * t) * Math.exp(-t * 330) +
        (0.05 + 0.16 * bright) * (Math.random() * 2 - 1) * Math.exp(-t * 260))
    }
  }
  let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v))
  for (let i = 0; i < n; i++) out[i] /= peak
  return buf
}
const loop = (buffer, to) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); s.start(); return s }
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g }

/** Rebuild the note for the car that is loaded. */
function tune() {
  if (tuned === car.id) return
  tuned = car.id; for (const l of layers) { l.src.stop(); l.g.disconnect() }
  const top = car.maps[0].limit; REF = [car.idle * 1.15, top * 0.29, top * 0.56, top * 0.92]
  layers = REF.map((rpm) => { const g = gain(0, drive); return { rpm, g, src: loop(cycleBuffer(rpm), g) } })
}

let player, clip, wanted, synthBus, gasBuffer, gas = null
/** The nitrous hiss: a real release of pressurised gas, looped for as long as it sprays. */
function hissing(on) {
  if (on && !gas) {
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = gasBuffer; src.loop = true; src.loopStart = 0.2; src.loopEnd = Math.min(0.64, gasBuffer.duration); g.gain.value = 0; g.gain.setTargetAtTime(0.34, ctx.currentTime, 0.02); src.connect(g); g.connect(master); src.start(); gas = { src, g }
  } else if (!on && gas) { const { src, g } = gas; gas = null; g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); src.stop(ctx.currentTime + 0.4) }
}
/** 'real' once the recording is in, 'loading' while it is not, 'none' if this car or page has no recording. */
export const sound = { state: 'none', clip: null }
function fetchReal() {
  if (wanted === car.id) return
  wanted = car.id; const id = car.id; stopClip(); player.hush(); player.set(null); player.rec = null; sound.state = 'loading'
  loadRecording(ctx, id).then((r) => { if (wanted !== id) return; player.set(r); player.rec = r; sound.state = r ? 'real' : 'none' })
}
export function startClip(done) {
  wake(); if (!player?.rec || clip || wanted !== car.id) return false
  sim.hold = sim.brake = sim.pedal = 0; if (sim.phase !== 'running') { sim.phase = 'running'; sim.onPhase?.('running') }
  player.hush(); clip = playOriginal(ctx, player.rec, master, () => { clip = null; sound.clip = null; sim.replay = null; done?.() }); sound.clip = clip; sim.replay = () => clip ? clip.rpm() : sim.rpm; return true
}
/** Called as the starter engages: use this car's real start-up when there is one. */
export function startUp(voice) { if (ctx && voice === 'real' && player?.rec && wanted === car.id && sim.phase === 'cranking') sim.script = playStart(ctx, player.rec, master) }
export function stopClip() { clip?.stop() }

export function wake() { // call from a click
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ctx.destination)
      master = gain(0, comp); synthBus = gain(1, master); player = makePlayer(ctx, master)
      body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 900; body.Q.value = 0.5
      drive = ctx.createWaveShaper(); const c = new Float32Array(1024)
      for (let i = 0; i < 1024; i++) c[i] = Math.tanh((i / 512 - 1) * 2.4)
      drive.curve = c; drive.connect(body); body.connect(synthBus)
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      gasBuffer = noise; loadSample(ctx, 'nitrous').then((b) => { if (b) gasBuffer = b })
      hissGain = gain(0, synthBus); hiss = ctx.createBiquadFilter(); hiss.type = 'bandpass'; hiss.Q.value = 0.8; hiss.connect(hissGain); loop(noise, hiss)
      whistleGain = gain(0, synthBus); whistle = ctx.createOscillator(); whistle.connect(whistleGain); whistle.start()
      starterGain = gain(0, synthBus); starter = ctx.createOscillator(); starter.type = 'sawtooth'
      const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 900; starter.connect(sf); sf.connect(starterGain); starter.start()
    }
    tune(); fetchReal(); ctx.resume?.()
  } catch { ctx = null }
}

export function updateAudio(on, voice, dt = 0.016) {
  const open = voice === 'track' ? 1.5 : 1
  if (!ctx) return
  tune(); fetchReal()
  const real = voice === 'real' && player.ready && !document.hidden
  hissing(on && sim.spray > 0.15 && !clip && !document.hidden)
  setIdle(real ? player.rec?.map.idle : 0)
  player.run(dt, real && on && !clip); synthBus.gain.setTargetAtTime(clip || (real && player.covers && (sim.phase !== 'cranking' || (sim.script && sim.crankFor > sim.script.crank - 0.04))) ? 0 : 1, ctx.currentTime, 0.03)
  const now = ctx.currentTime, to = (p, v, k = 0.03) => p.setTargetAtTime(v, now, k), { rpm, load, turbo, blowoff, phase, cut } = sim
  to(master.gain, on && !document.hidden ? 0.5 : 0, 0.05)
  const lvl = phase === 'running' ? 0.3 + 0.5 * load + 0.18 * (rpm / REDLINE) : phase === 'cranking' ? 0.16 : Math.min(0.25, rpm / 3000)
  layers.forEach((l, i) => {
    const lo = REF[i - 1] ?? 0, hi = REF[i + 1] ?? 1e9
    const w = rpm <= l.rpm ? (i ? Math.max(0, (rpm - lo) / (l.rpm - lo)) : 1) : Math.max(0, 1 - (rpm - l.rpm) / (hi - l.rpm))
    to(l.g.gain, Math.sqrt(w) * lvl * (cut > 0 ? 0.35 : sim.fuel || phase !== 'running' ? 1 : 0.5) * (open > 1 ? 1.45 : 1), 0.02)
    to(l.src.playbackRate, Math.max(0.05, rpm / l.rpm), 0.02)
  })
  to(body.frequency, 500 * open * open + 5200 * open * (0.25 * (rpm / REDLINE) * car.tone.drive + 0.75 * load * (0.4 + 0.6 * rpm / REDLINE)))
  to(hiss.frequency, blowoff > 0.05 ? 2600 : 900 + 3200 * turbo)
  to(hissGain.gain, 0.035 * turbo * load + car.tone.air * 0.45 * load * (rpm / REDLINE) + 0.4 * blowoff * blowoff)
  to(whistle.frequency, 1500 + 7200 * turbo, 0.05)
  to(whistleGain.gain, 0.011 * turbo * turbo * (0.3 + load))
  to(starter.frequency, 150 + rpm * 0.35)
  to(starterGain.gain, phase === 'cranking' ? 0.32 : 0, 0.02)
}
