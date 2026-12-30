import { useEffect, useRef } from 'react'
import { onFrame } from '../scene/stage.js'
import { sim, toggleEngine, throttleFor, cycle, pinY, flame, pressure, strokeOf, FIRE, REDLINE, MAX_BOOST } from '../sim.js'
import { useStore } from '../store.js'
import { wake, startUp } from '../audio.js'

const BARS = 80, SCALE = 8000
export const start = () => { wake(); toggleEngine(); startUp('real') }

function RevStrip() {
  const root = useRef()
  useEffect(() => {
    const bars = [...root.current.querySelectorAll('i')]; let lit = -1
    return onFrame(() => { const n = Math.round((sim.rpm / SCALE) * BARS); if (n !== lit) { lit = n; bars.forEach((b, i) => b.classList.toggle('on', i < n)) } })
  }, [])
  return (
    <div className="revs" ref={root} aria-hidden="true">
      <div className="bars">{Array.from({ length: BARS }, (_, i) => <i key={i} className={i >= (REDLINE / SCALE) * BARS ? 'red' : ''} style={{ height: `${34 + 66 * Math.pow(i / BARS, 1.5)}%` }} />)}</div>
      <div className="nums">{Array.from({ length: 9 }, (_, i) => <b key={i} style={{ left: `${(i / 8) * 100}%` }}>{i}</b>)}</div>
    </div>
  )
}

function Readouts() {
  const r = useRef({}), ref = (k) => (el) => { r.current[k] = el }
  useEffect(() => { let t = 0; return onFrame((dt) => {
    if ((t += dt) < 0.06) return; t = 0; const q = r.current
    q.rpm.textContent = Math.round(sim.rpm / 10) * 10
    q.boost.textContent = (sim.boost < -0.004 ? '−' : '') + Math.abs(sim.boost).toFixed(2); q.bar.style.transform = `scaleX(${Math.max(0, sim.boost / MAX_BOOST)})`
    q.ps.textContent = Math.round(sim.kw * 1.35962); q.nm.textContent = Math.round(sim.torque)
  }) }, [])
  return (
    <div className="reads">
      <div className="rpm"><b ref={ref('rpm')}>0</b><span>rpm</span></div>
      <dl>
        <div><dt>Boost</dt><dd><b ref={ref('boost')}>0.00</b> bar</dd><i className="meter"><i ref={ref('bar')} /></i></div>
        <div><dt>Power</dt><dd><b ref={ref('ps')}>0</b> PS</dd></div>
        <div><dt>Torque</dt><dd><b ref={ref('nm')}>0</b> Nm</dd></div>
      </dl>
    </div>
  )
}

const short = (s) => (s === 'Compression' ? 'Compress' : s)
/** Six cylinders in firing order, drawn live. */
function Cylinders() {
  const root = useRef()
  useEffect(() => {
    const g = [...root.current.querySelectorAll('g[data-c]')].map((el) => ({ c: +el.dataset.c - 1, p: el.querySelector('.pis'), f: el.querySelector('.fire'), t: el.querySelector('.st') })); let t = 0
    return onFrame((dt) => { t += dt; const words = t > 0.12; if (words) t = 0
      for (const { c, p, f, t: tx } of g) { const d = cycle(c), y = 8 + (1.89 - pinY(d)) * 40; p.setAttribute('transform', `translate(0 ${y})`); f.setAttribute('height', Math.max(0, y - 6)); f.style.opacity = flame(d); if (words) tx.textContent = short(strokeOf(d)) } })
  }, [])
  return (
    <div className="cyls"><h2>Firing order</h2>
      <svg ref={root} viewBox="0 0 318 92" role="img" aria-label="Six cylinders in firing order 1, 5, 3, 6, 2, 4">
        {FIRE.map((c, i) => <g key={c} data-c={c} transform={`translate(${i * 54 + 3} 0)`}><rect className="fire" x="3" y="6" width="36" height="10" /><path d="M1.5 4V70M40.5 4V70M1.5 4H40.5" className="wall" /><g className="pis" transform="translate(0 8)"><rect x="3" width="36" height="24" rx="2" /><text x="21" y="18.5" className="no">{c}</text></g><text x="21" y="84" className="st">{short(strokeOf(cycle(c - 1, 0)))}</text></g>)}
      </svg>
    </div>
  )
}

function Trace() {
  const cv = useRef(), now = useRef()
  useEffect(() => {
    const el = cv.current, g = el.getContext('2d'); let w = 0, h = 0, t = 0, peak = 30
    const size = () => { const k = Math.min(2, devicePixelRatio || 1); w = el.clientWidth; h = el.clientHeight; el.width = w * k; el.height = h * k; g.setTransform(k, 0, 0, k, 0, 0) }
    const ro = new ResizeObserver(size); ro.observe(el); size()
    const off = onFrame((dt) => {
      if ((t += dt) < 0.033 || !w) return; t = 0
      const cs = getComputedStyle(el), lit = cs.getPropertyValue('--lit'), pts = []
      let hi = 24; for (let x = 0; x <= w; x += 2) { const v = pressure((x / w) * 720 < 360 ? (x / w) * 720 + 360 : (x / w) * 720 - 360); pts.push([x, v]); hi = Math.max(hi, v) }
      peak += (hi * 1.12 - peak) * 0.15
      const Y = (v) => h - 5 - (v / peak) * (h - 12), d = cycle(0), px = ((d + 360) % 720) / 720 * w
      g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.1)'; for (const k of [0.25, 0.5, 0.75]) g.fillRect(k * w, 0, 1, h)
      g.beginPath(); pts.forEach(([x, v], i) => (i ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v)))); g.strokeStyle = lit; g.lineWidth = 2; g.stroke()
      g.lineTo(w, h); g.lineTo(0, h); g.globalAlpha = 0.16; g.fillStyle = lit; g.fill(); g.globalAlpha = 1
      const v = pressure(d); g.fillStyle = '#ff4a35'; g.fillRect(px - 0.75, 0, 1.5, h); g.beginPath(); g.arc(px, Y(v), 4.5, 0, 7); g.fill()
      now.current.textContent = `${v.toFixed(v < 10 ? 1 : 0)} bar`
    })
    return () => { off(); ro.disconnect() }
  }, [])
  return <div className="trace"><h2>Pressure, cyl 1 <b ref={now}>1.0 bar</b></h2><canvas ref={cv} role="img" aria-label="Cylinder 1 pressure over one four-stroke cycle" /><p><span>Intake</span><span>Compress</span><span>Power</span><span>Exhaust</span></p></div>
}

// [name, throttle, dyno brake speed]: the two peaks are held at full throttle against a brake, as on a real dyno.
const PRESETS = [['Idle', 0, 0], ['Cruise', throttleFor(2600), 0], ['Peak torque', 1, 4000], ['Peak power', 1, 6250], ['Limiter', 1, 0]]
function Throttle() {
  const slider = useRef(), out = useRef(), pedal = useRef()
  useEffect(() => onFrame(() => { out.current.textContent = `${Math.round(sim.throttle * 100)} %`; pedal.current.style.setProperty('--press', sim.throttle.toFixed(3)); if (document.activeElement !== slider.current) slider.current.value = sim.hold * 100 }), [])
  const hold = (v, brake = 0) => { sim.hold = v; sim.brake = brake; slider.current.value = v * 100; if (v > 0 && sim.phase === 'off') start() }
  const press = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); if (sim.phase === 'off') start(); sim.pedal = 1 }
  const lift = () => { sim.pedal = 0 }
  return (
    <>
      <div className="hold"><h2>Throttle <b ref={out}>0 %</b></h2>
        <input ref={slider} id="throttle" type="range" min="0" max="100" defaultValue="0" aria-label="Hold the throttle open" onChange={(e) => hold(e.target.value / 100)} />
        <div className="presets">{PRESETS.map(([n, v, brake]) => <button key={n} onClick={() => hold(v, brake)}>{n}</button>)}</div>
      </div>
      <button className="pedal" ref={pedal} onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === 'Enter') sim.pedal = 1 }} onKeyUp={lift} onBlur={lift} aria-label="Accelerator, press and hold"><span><i /><i /><i /><i /><i /></span>Hold to rev</button>
    </>
  )
}

export default function Dock() {
  const phase = useStore((s) => s.phase)
  return (
    <footer className="dock">
      <RevStrip />
      <div className="row">
        <button className={`start ${phase}`} onClick={start} aria-pressed={phase !== 'off'}><i />{phase === 'off' ? <>Start<br />engine</> : phase === 'cranking' ? <>Crank<br />ing</> : <>Stop<br />engine</>}</button>
        <Readouts /><Cylinders /><Trace /><Throttle />
      </div>
    </footer>
  )
}
