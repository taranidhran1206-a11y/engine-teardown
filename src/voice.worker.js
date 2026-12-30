import { renderLoop } from './voice.js'
self.onmessage = ({ data }) => { for (const j of data.jobs) { const o = renderLoop(data.voice, data.fireAt, j.rpm, j.on, data.seed); self.postMessage({ ...o, on: j.on, i: j.i, key: data.key }, [o.L.buffer, o.R.buffer]) } }
