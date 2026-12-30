import { useEffect, useRef } from 'react'
import { onFrame } from '../scene/stage.js'
import { useStore, setState, get } from '../store.js'
import { wake } from '../audio.js'
import { sim, car, loadCar, REDLINE } from '../sim.js'
import { ASSEMBLIES, ACCENTS, paintsFor } from './config.js'

const TOGGLES = [['labels', 'Labels'], ['spin', 'Turntable'], ['flow', 'Airflow'], ['burn', 'Combustion'], ['dark', 'Dark mode'], ['sound', 'Sound']]
const mouse = (f) => (e) => e.pointerType === 'mouse' && f()

/** What the engine computer is asking for, live, with the car's own maps to switch between. */
function Ecu() {
  const m = useStore((s) => s.map), root = useRef(), e = car.ecu
  useEffect(() => { let t = 1; const d = root.current.querySelectorAll('dd'); return onFrame((dt) => { if ((t += dt) < 0.09) return; t = 0; const on = sim.phase === 'running'
    const v = [!on ? 'Off' : sim.cut > 0 ? 'Limiter' : sim.spray > 0.3 ? 'Nitrous' : sim.fuel ? 'Fuel on' : 'Fuel cut', `${REDLINE}`, on ? `${sim.advance.toFixed(0)}° BTDC` : '–', on && sim.fuel ? `λ ${sim.lambda.toFixed(2)}` : '–', `${sim.pulse.toFixed(1)} ms`, `${sim.rail.toFixed(e.rail < 10 ? 1 : 0)} bar`, e.vtec ? (sim.high ? 'High cam' : 'Low cam') : e.seq ? `${Math.round(sim.cams)} %` : e.cam[1] ? `${Math.round(sim.cams)}°` : 'Fixed', e.port ? 'Port' : !e.dual ? 'Direct' : !sim.pulse ? '–' : sim.direct < 0.1 ? 'Port' : sim.direct > 0.9 ? 'Port + direct' : 'Blending']
    v.forEach((x, i) => { if (d[i].textContent !== x) d[i].textContent = x }) }) }, [e])
  return (
    <section className="sec ecu"><header><h2>C / Engine computer</h2><span>{e.unit}</span></header>
      <div className="seg maps">{car.maps.map((k, i) => <button key={k.name} className={m === i ? 'on' : ''} aria-pressed={m === i} onClick={() => { loadCar(car.id, i); setState({ map: i }) }}><span>{k.note}</span><b>{k.name}</b></button>)}</div>
      <dl ref={root}>{['State', 'Limit', 'Spark', 'Mixture', 'Pulse', 'Rail', e.cam[0], 'Fuel'].map((n, i) => <div key={n}><dt>{n}</dt><dd className={i ? '' : 'state'}>–</dd></div>)}</dl>
      <p>{e.quirk}</p>
      <details><summary>Where the numbers come from</summary>{car.sources.map(([n, u]) => <a key={u + n} href={u} target="_blank" rel="noreferrer">{n}</a>)}<p>Estimated here, because no published figure turned up: {car.est.join(', ')}. The factory software itself is locked and copyrighted, so this models what it does, not its code.</p></details>
    </section>
  )
}

export default function Right({ parts, pieces }) {
  const s = useStore(), root = useRef(), groups = ASSEMBLIES.filter((a) => parts.some((p) => p.group === a.id))
  useEffect(() => {
    const cells = [...root.current.querySelectorAll('[data-live]')].map((el) => [el, parts.find((p) => p.id === el.dataset.live)]); let t = 1
    return onFrame((dt) => { if ((t += dt) < 0.18) return; t = 0; for (const [el, p] of cells) { const v = p.live(); if (el.textContent !== v) el.textContent = v } })
  }, [parts])
  const pick = (id) => setState({ selected: get().selected === id ? null : id, panel: false })
  return (
    <aside className={`panel right ${s.panel ? 'open' : ''}`} ref={root} aria-label="Parts and display">
      <section className="sec"><header><h2>A / Assemblies</h2><span>Click to isolate</span></header>
        <div className="list">{groups.map((a) => <button key={a.id} className={`rowb ${s.isolated === a.id ? 'on' : ''}`} aria-pressed={s.isolated === a.id} onPointerEnter={mouse(() => setState({ peek: a.id }))} onPointerLeave={() => setState({ peek: null })} onClick={() => setState({ isolated: s.isolated === a.id ? null : a.id, selected: null, peek: null })}><i>{a.code}</i><span>{a.name}</span><em>{parts.filter((p) => p.group === a.id).reduce((n, p) => n + p.pieces, 0)}</em></button>)}</div>
      </section>
      <section className="sec"><header><h2>B / Display</h2><span>Toggles</span></header>
        <div className="togs">{TOGGLES.map(([k, n]) => <button key={k} className={s[k] ? 'on' : ''} aria-pressed={s[k]} onClick={() => { if (k === 'sound') wake(); setState({ [k]: !s[k] }) }}><i /><span>{n}</span><em>{s[k] ? 'On' : 'Off'}</em></button>)}</div>
        <div className="paints" role="radiogroup" aria-label="Colour"><span>{ACCENTS[s.paint].name}</span>{paintsFor(car.id).map(([id, a]) => <button key={id} role="radio" aria-checked={s.paint === id} aria-label={a.name} title={a.name} style={{ '--c': a.fill }} onClick={() => setState({ paint: id })} />)}</div>
      </section>
      <Ecu />
      <section className="sec subs"><header><h2>D / Subsystems</h2><span>{parts.length} parts / {pieces} pieces</span></header>
        <div className="list">{groups.map((a) => <div key={a.id}><h3>{a.code} / {a.name}</h3>{parts.filter((p) => p.group === a.id).map((p) => <button key={p.id} className={`rowb ${s.selected === p.id ? 'on' : ''}`} onPointerEnter={mouse(() => setState({ hovered: p.id }))} onPointerLeave={() => setState({ hovered: null })} onClick={() => pick(p.id)}><i>{p.code}</i><span>{p.name}</span>{p.live ? <em data-live={p.id}>{p.live()}</em> : <em>Fixed</em>}</button>)}</div>)}</div>
      </section>
    </aside>
  )
}
