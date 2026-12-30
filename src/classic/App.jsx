import { useEffect, useRef, useState } from 'react'
import { createStage, onFrame } from '../scene/stage.js'
import { sim, car, FIRE, loadCar, cycle, strokeOf, pressure } from '../sim.js'
import { CARS } from '../cars.js'
import { useStore, setState, get } from '../store.js'
import { wake } from '../audio.js'
import { recordingOf } from '../recorded.js'
import Car, { CarStill } from '../ui/Car.jsx'
import Left, { Controls } from './Left.jsx'
import Right from './Right.jsx'
import { ACCENTS, ASSEMBLIES, PAPER, labelSet, layerName, paintsFor, regroup, strip, theme } from './config.js'

const clock = (s) => [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':')

const born = performance.now()
addEventListener('pointerdown', () => wake(), { once: true, capture: true })
const garage = Object.values(CARS)
/** Cover the page, let that paint, then load the next engine underneath. */
function swap(id) {
  if (id === get().car) return
  setState({ swapping: id })
  setTimeout(() => { loadCar(id); setState({ car: id, map: 0, paint: paintsFor(id)[0][0], selected: null, isolated: null, hovered: null, peek: null, explode: 0, paused: false, phase: 'off', data: false, panel: false }); setTimeout(() => setState({ swapping: false }), 60) }, 60)
}

function Top() {
  const r = useRef(), s = useStore()
  useEffect(() => { let t = 1; const v = r.current.querySelectorAll('b'); return onFrame((dt) => { if ((t += dt) < 0.08) return; t = 0; const g = get()
    v[0].textContent = (Math.round(sim.rpm / 10) * 10).toLocaleString('en'); v[1].textContent = `${sim.boost < -0.004 ? '−' : ''}${Math.abs(sim.boost).toFixed(2)} bar`; v[2].textContent = clock((performance.now() - born) / 1000); v[3].textContent = Math.floor(sim.revs).toLocaleString('en')
    v[4].textContent = g.paused ? 'Paused' : g.explode > 0.02 ? 'Teardown' : sim.phase === 'running' ? (sim.cut > 0 ? 'Limiter' : sim.spray > 0.3 ? 'Nitrous' : 'Running') : sim.phase === 'cranking' ? 'Cranking' : 'Stopped' }) }, [])
  return (
    <header className="top">
      <div className="brand"><h1>{car.engine} /</h1></div>
      <button className="pick" aria-haspopup="dialog" aria-expanded={s.garage} onClick={() => setState({ garage: !s.garage, data: false, panel: false })}>{car.make} {car.name}<i /></button>
      <div className="reads" ref={r}>{[['Rpm', '0', 'hot'], [car.turbo ? 'Boost' : 'Vacuum', '0.00 bar', 'mid'], ['Session uptime', '00:00:00', 'wide'], ['Revolutions since you arrived', '0', 'wide rev'], ['Status', 'Stopped', 'hot mid']].map(([n, v, c]) => <div key={n} className={c}><span>{n}</span><b>{v}</b></div>)}</div>
      <button className="drawer" aria-pressed={s.data} onClick={() => setState({ data: !s.data, panel: false })}>Data</button><button className="drawer" aria-pressed={s.panel} onClick={() => setState({ panel: !s.panel, data: false })}>Parts</button>
    </header>
  )
}

/** Every car, drawn to one scale. */
function Garage() {
  const now = useStore((s) => s.car), first = useRef()
  useEffect(() => { first.current?.focus() }, [])
  return (
    <div className="garage" role="dialog" aria-modal="true" aria-label="Choose a car">
      <header><h2>Garage</h2><button onClick={() => setState({ garage: false })}>Close</button></header>
      <ul>{garage.map((c) => <li key={c.id}><button ref={c.id === now ? first : null} aria-current={c.id === now} onClick={() => { setState({ garage: false }); swap(c.id) }}><CarStill id={c.id} color={paintsFor(c.id)[0][1].fill} /><b>{c.make} {c.name}</b><span>{c.layout}, {c.aspiration.toLowerCase()}</span><em>{c.maps[0].note}</em><small className={recordingOf(c.id) ? 'real' : ''}>{!recordingOf(c.id) ? 'Synth sound' : recordingOf(c.id).idle ? 'Real recorded sound' : 'Real sound, synth idle'}</small></button></li>)}</ul>
    </div>
  )
}

/** Cold blue light at the edges while the nitrous sprays. */
function Rush() {
  const el = useRef(); useEffect(() => onFrame(() => { el.current.style.opacity = sim.spray.toFixed(2) }), [])
  return <div className="rush" ref={el} aria-hidden="true" />
}

function Trace() {
  const cv = useRef()
  useEffect(() => {
    const el = cv.current, g = el.getContext('2d'), buf = []; let w = 0, h = 0, last = sim.theta, peak = 30
    const size = () => { const k = Math.min(2, devicePixelRatio || 1); w = el.clientWidth; h = el.clientHeight; el.width = w * k; el.height = h * k; g.setTransform(k, 0, 0, k, 0, 0) }
    const ro = new ResizeObserver(size); ro.observe(el); size()
    const off = onFrame((dt) => {
      if (!w) return
      if (!get().paused) { const go = (((sim.theta - last) % 720) + 720) % 720, n = Math.max(1, Math.ceil(go / 5)), px = dt * 95; for (let i = 1; i <= n; i++) buf.push([px / n, sim.rpm > 0 ? pressure(cycle(0, last + (go * i) / n)) : 1]); last = sim.theta }
      let len = 0, i = buf.length; while (i > 0 && len < w) len += buf[--i][0]; if (i > 0) buf.splice(0, i)
      let hi = 26; for (const [, v] of buf) hi = Math.max(hi, v); peak = Math.max(hi * 1.1, peak + (hi * 1.1 - peak) * 0.03)
      const cs = getComputedStyle(el); g.clearRect(0, 0, w, h); g.fillStyle = cs.color; g.globalAlpha = 0.22; g.fillRect(0, h - 9, w, 1); g.globalAlpha = 1
      g.beginPath(); let x = 0; buf.forEach(([d, v], k) => { x += d; const y = h - 10 - (v / peak) * (h - 34); k ? g.lineTo(x, y) : g.moveTo(x, y) }); g.strokeStyle = cs.getPropertyValue('--acct'); g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke()
      if (buf.length) { g.beginPath(); g.arc(Math.min(x, w - 3), h - 10 - (buf[buf.length - 1][1] / peak) * (h - 34), 3, 0, 7); g.fillStyle = cs.getPropertyValue('--acct'); g.fill() }
    })
    return () => { off(); ro.disconnect() }
  }, [])
  return <div className="trace"><h2>Cylinder 1 pressure, live</h2><canvas ref={cv} role="img" aria-label="Live pressure in cylinder 1" /></div>
}

function Bottom() {
  const target = useStore((s) => s.explode), paused = useStore((s) => s.paused), slow = useStore((s) => s.slow), input = useRef(), pc = useRef(), layer = useRef(), stroke = useRef(), deg = useRef(), [used, setUsed] = useState(false)
  useEffect(() => { let t = 1; return onFrame((dt, shown) => {
    pc.current.textContent = `${Math.round(shown * 100)} %`; if (document.activeElement !== input.current) input.current.value = shown * 100
    if ((t += dt) < 0.1) return; t = 0; layer.current.textContent = layerName(shown); const d = cycle(0); stroke.current.textContent = strokeOf(d); deg.current.textContent = `${String(Math.floor(d)).padStart(3, '0')}° / 720°`
  }) }, [])
  const apart = target > 0.5
  return (
    <footer className="bottom">
      <div className="exrow">
        <button className={`exbtn ${apart ? 'on' : ''} ${used ? '' : 'hint'}`} onClick={() => { setUsed(true); setState({ explode: apart ? 0 : 1, selected: null }) }}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={apart ? 'M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5' : 'M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4M1 1l5 5M15 1l-5 5M15 15l-5-5M1 15l5-5'} /></svg>{apart ? 'Assemble' : 'Explode'}</button>
        <input ref={input} id="explode" type="range" min="0" max="100" step="0.2" defaultValue="0" aria-label="How far the engine is stripped down" onChange={(e) => { setUsed(true); setState({ explode: e.target.value / 100 }) }} onPointerUp={(e) => e.currentTarget.blur()} />
        <output ref={pc} htmlFor="explode">0 %</output><span className="layer" ref={layer}>Assembled</span>
      </div>
      <div className="trrow">
        <button className="tbtn" aria-pressed={paused} onClick={() => setState({ paused: !paused })}><i className={paused ? 'play' : 'pause'} />{paused ? 'Play' : 'Pause'}</button>
        <button className="tbtn" aria-pressed={slow > 20} onClick={() => setState({ slow: slow > 20 ? 20 : 120 })}><b>{slow > 20 ? '1/120' : '1/20'}</b>Slow</button>
        <Trace />
        <div className="stroke"><span>Cylinder 1 stroke</span><b ref={stroke}>Power</b><span ref={deg}>000° / 720°</span></div>
      </div>
      <div className="foot"><span>Educational simulation, not engineering data. Not affiliated with any car maker. Layout after the <a href="https://alaaddingg.github.io/rb26/" target="_blank" rel="noreferrer">RB-26 TT simulator</a>.</span><span>W = gas · N = nitrous · Space = pause</span></div>
    </footer>
  )
}

function Card({ parts }) {
  const id = useStore((s) => s.selected), p = parts.find((q) => q.id === id)
  if (!p) return null
  return <section className="card" aria-live="polite"><button onClick={() => setState({ selected: null })} aria-label="Close part details">×</button><i>{p.code}</i><h2>{p.name}</h2><p>{p.info}</p><footer><span>{ASSEMBLIES.find((a) => a.id === p.group).name} / {p.pieces} {p.pieces === 1 ? 'piece' : 'pieces'}</span><span>Esc to clear</span></footer></section>
}

export default function App() {
  const id = useStore((s) => s.car), next = useStore((s) => s.swapping), open = useStore((s) => s.garage)
  return <><Bench key={id} />{open && <Garage />}{next && <div className="swap" role="status">{CARS[next].make} {CARS[next].name}<span>Assembling the {CARS[next].layout.toLowerCase()}…</span></div>}</>
}

function Bench() {
  const canvas = useRef(), tags = useRef(), lines = useRef(), [stage, setStage] = useState(null), [error, setError] = useState(null)
  const paint = useStore((s) => s.paint), dark = useStore((s) => s.dark), open = useStore((s) => s.data || s.panel), isolated = useStore((s) => s.isolated)
  useEffect(() => {
    let st
    try { st = createStage(canvas.current, tags.current, lines.current, { theme, regroup, strip, labelSet, labelText: (p) => [p.code, p.name], near: true, focus: true, ghostly: 0.15, plan: true }); setStage(st); if (import.meta.env.DEV || location.hash === '#debug') window.__stage = { st, sim, get, setState } } catch (e) { console.error(e); setError('This browser could not start 3D graphics (WebGL). Try another browser, or turn on hardware acceleration.') }
    sim.onPhase = (phase) => setState({ phase })
    const key = (e) => {
      const typing = e.target.closest?.('input,button')
      if (e.code === 'Escape') setState({ selected: null, isolated: null, panel: false, data: false, garage: false })
      if (e.code === 'Space' && !typing) { e.preventDefault(); setState({ paused: !get().paused }) }
      if (e.code === 'KeyE') setState({ explode: get().explode > 0.5 ? 0 : 1 })
      if (e.code === 'KeyW' && !e.repeat) sim.pedal = 1
      if (e.code === 'KeyN' && !e.repeat) sim.nos = true
    }
    const up = (e) => { if (e.code === 'KeyW') sim.pedal = 0; if (e.code === 'KeyN') sim.nos = false }, blur = () => { sim.pedal = 0; sim.nos = false }
    addEventListener('keydown', key); addEventListener('keyup', up); addEventListener('blur', blur)
    return () => { removeEventListener('keydown', key); removeEventListener('keyup', up); removeEventListener('blur', blur); st?.dispose() }
  }, [])
  useEffect(() => {
    const r = document.documentElement.style, a = ACCENTS[paint], p = PAPER[dark ? 'dark' : 'light']
    for (const [k, v] of Object.entries({ bg: p.bg, ink: p.ink, acc: a.fill, on: a.on, acct: dark ? a.dark : a.light, car: a.fill, hot: a.on, smoke: dark ? '#c9ced4' : '#6d7278' })) r.setProperty(`--${k}`, v)
    r.colorScheme = dark ? 'dark' : 'light'
  }, [paint, dark])
  return (
    <div className="app">
      <Top />
      <main className="stage">
        <canvas ref={canvas} aria-label="3D model of the engine. Drag to rotate, scroll to zoom, click a part." /><svg className="lines" ref={lines} aria-hidden="true" /><div className="tags" ref={tags} />
        <div className="side"><Car puff id={car.id} /><p><span>Vehicle locator</span><span>Engine bay</span></p></div>
        <p className="anno tl">{car.model}<br />{car.aspiration}, {car.layout.toLowerCase()}<br />{car.spec}</p>
        <p className="anno tr">Firing order {FIRE.join('-')}<br />Drag to rotate · scroll to zoom · click a part</p>
        <i className="cross a" /><i className="cross b" /><i className="cross c" />
        <Rush /><Controls />
        {stage && <Card parts={stage.parts} />}{isolated && <button className="back" onClick={() => setState({ isolated: null })}>Show all assemblies</button>}
        {error && <p className="error">{error}</p>}
      </main>
      <Left />{stage && <Right parts={stage.parts} pieces={stage.pieces} />}
      {open && <button className="scrim" aria-label="Close panel" onClick={() => setState({ data: false, panel: false })} />}
      <Bottom />
    </div>
  )
}
