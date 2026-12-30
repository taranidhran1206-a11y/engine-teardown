/* The real recordings, played untouched. Each comes with a map of how fast that engine was turning at every instant. */
const MAPS = import.meta.glob('./sounds/*.json', { eager: true, import: 'default' })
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

const prepare = (buffer, map) => ({ buffer, map, rpm: Float32Array.from(map.rpm, (v) => v * 10), hop: map.hop })
const at = (r, arr, t) => { const f = Math.max(0, Math.min(arr.length - 1.001, t / r.hop)), i = Math.floor(f); return arr[i] + (arr[i + 1] - arr[i]) * (f - i) }

/** A short extra sound that sits beside the page's recordings. */
export async function loadSample(ctx, name) {
  for (const f of FOLDERS) try { const r = await fetch(`${f}${name}.mp3`); if (r.ok) return await ctx.decodeAudioData(await r.arrayBuffer()) } catch { /* try the next place */ }
  return null
}

/** The untouched clip. The engine on screen follows the revs measured from it. */
export function playOriginal(ctx, rec, out, done) {
  const [a, b] = rec.map.clip, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = rec.buffer; g.gain.value = 0.85; src.connect(g); g.connect(out)
  const t0 = ctx.currentTime + 0.05; src.start(t0, a, b - a); src.onended = () => done()
  return { stop() { try { src.stop() } catch { /* already over */ } }, length: b - a, time: () => Math.max(0, Math.min(b - a, ctx.currentTime - t0)), rpm() { return at(rec, rec.rpm, a + this.time()) } }
}
