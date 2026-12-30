import { useEffect, useRef, useState } from 'react'
import { createStage, onFrame } from './scene/stage.js'
import { sim } from './sim.js'
import { useStore, setState, get } from './store.js'
import { PAINTS, paintOf } from './paints.js'
import Dock from './ui/Dock.jsx'
import Car from './ui/Car.jsx'
import { recordingOf } from './recorded.js'
import { PartsPanel, Card } from './ui/Parts.jsx'

function Explode() {
  const target = useStore((s) => s.explode), input = useRef(), out = useRef()
  useEffect(() => onFrame((_, shown) => { const p = Math.round(shown * 100); out.current.textContent = p === 0 ? 'Assembled' : p === 100 ? 'Fully apart' : `${p} % apart`; if (document.activeElement !== input.current) input.current.value = shown * 100; input.current.style.setProperty('--v', `${input.current.value}%`) }), [])
  return (
    <div className="explode">
      <button onClick={() => setState({ explode: target > 0.5 ? 0 : 1, xray: false })}>{target > 0.5 ? 'Put it back together' : 'Take it apart'}</button>
      <input ref={input} id="explode" type="range" min="0" max="100" step="0.5" defaultValue="0" aria-label="How far apart the engine is" onChange={(e) => setState({ explode: e.target.value / 100 })} onPointerUp={(e) => e.currentTarget.blur()} />
      <output ref={out} htmlFor="explode">Assembled</output>
    </div>
  )
}

const VIEWS = [['labels', 'Labels'], ['spin', 'Turntable'], ['xray', 'See inside'], ['flow', 'Airflow'], ['sound', 'Sound']]
function Top() {
  const s = useStore()
  return (
    <header className="top">
      <div className="name"><h1>BMW M4 engine teardown</h1><p>S58 twin-turbo straight-six, 510 PS. Readings are simulated.</p></div>
      <div className="views" role="group" aria-label="Display">
        {VIEWS.map(([k, n]) => <button key={k} aria-pressed={s[k]} onClick={() => setState({ [k]: !s[k] })}>{n}</button>)}
        <label>Motion<select id="slow" value={s.paused ? 0 : s.slow} onChange={(e) => { const v = +e.target.value; setState(v ? { slow: v, paused: false } : { paused: true }) }}><option value="1">Real speed</option><option value="6">6× slower</option><option value="20">20× slower</option><option value="80">80× slower</option><option value="0">Frozen</option></select></label>
      </div>
      <div className="paints" role="radiogroup" aria-label="Paint">{PAINTS.map((p) => <button key={p.id} role="radio" aria-checked={s.paint === p.id} aria-label={p.name} title={p.name} style={{ '--c': p.car }} onClick={() => setState({ paint: p.id })} />)}</div>
      <button className="openparts" onClick={() => setState({ panel: !s.panel })}>Parts</button>
    </header>
  )
}

const clip = recordingOf('m4')?.credits[0]
export default function App() {
  const canvas = useRef(), tags = useRef(), lines = useRef(), [stage, setStage] = useState(null), [error, setError] = useState(null)
  const paint = useStore((s) => s.paint), isolated = useStore((s) => s.isolated), selected = useStore((s) => s.selected)

  useEffect(() => {
    let st
    try { st = createStage(canvas.current, tags.current, lines.current); setStage(st); if (import.meta.env.DEV || location.hash === '#debug') window.__stage = { st, sim, get, setState } } catch (e) { console.error(e); setError('This browser could not start 3D graphics (WebGL). Try another browser, or turn on hardware acceleration.') }
    sim.onPhase = (phase) => setState({ phase })
    const key = (e) => {
      if (e.target.closest?.('input,select,button,summary') && e.code !== 'KeyW') return
      if (e.code === 'Space') { e.preventDefault(); setState({ paused: !get().paused }) }
      if (e.code === 'Escape') setState({ selected: null, isolated: null, panel: false })
      if (e.code === 'KeyE') setState({ explode: get().explode > 0.5 ? 0 : 1 })
      if (e.code === 'KeyW' && !e.repeat) sim.pedal = 1
      if (st && e.code.startsWith('Arrow')) { st.cam.vaz += e.code === 'ArrowLeft' ? -1.4 : e.code === 'ArrowRight' ? 1.4 : 0; st.cam.vel += e.code === 'ArrowUp' ? 1 : e.code === 'ArrowDown' ? -1 : 0 }
    }
    const up = (e) => { if (e.code === 'KeyW') sim.pedal = 0 }, blur = () => { sim.pedal = 0 }
    addEventListener('keydown', key); addEventListener('keyup', up); addEventListener('blur', blur)
    return () => { removeEventListener('keydown', key); removeEventListener('keyup', up); removeEventListener('blur', blur); st?.dispose() }
  }, [])
  useEffect(() => { const p = paintOf(paint), r = document.documentElement.style; for (const k of ['bg', 'ink', 'hot', 'dock', 'lit', 'car']) r.setProperty(`--${k}`, p[k]) }, [paint])
  useEffect(() => { stage?.resize() }, [stage, selected])

  return (
    <div className="app">
      <Top />
      <main className={`stage ${selected ? 'has-card' : ''} ${isolated ? 'has-back' : ''}`}>
        <p className="giant" aria-hidden="true">M4</p>
        <canvas ref={canvas} aria-label="3D model of the engine. Drag to turn it, scroll to zoom, click a part for details." />
        <svg className="lines" ref={lines} aria-hidden="true" /><div className="tags" ref={tags} />
        {error && <p className="error">{error}</p>}
        <div className="side">{stage && <Card parts={stage.parts} />}{!selected && <div className="where"><Car /><p>{paintOf(paint).name}</p>{clip && <p className="credit">Engine sound measured from: <a href={clip.page} target="_blank" rel="noreferrer">{clip.title}</a> by {clip.by}, <a href={clip.licenseUrl} target="_blank" rel="noreferrer">{clip.license}</a>.</p>}</div>}</div>
        {isolated && <button className="back" onClick={() => setState({ isolated: null })}>Show the whole engine</button>}
        <Explode />
      </main>
      {stage && <PartsPanel parts={stage.parts} pieces={stage.pieces} />}
      <Dock />
    </div>
  )
}
