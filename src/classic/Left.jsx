import { useEffect, useRef, useState } from 'react'
import { onFrame } from '../scene/stage.js'
import { sim, car, map, FIRE, IDLE, REDLINE, cycle, flame, toggleEngine, throttleFor, loadCar } from '../sim.js'
import { useStore, setState, get } from '../store.js'
import { wake, sound, startClip, startUp, stopClip } from '../audio.js'
import { recordingOf } from '../recorded.js'

const every = (ms, f) => { let t = 1e9; return onFrame((dt) => { if ((t += dt * 1000) >= ms) { t = 0; f() } }) }
const Sec = ({ n, title, note, children }) => <section className="sec"><header><h2>{n} / {title}</h2><span>{note}</span></header>{children}</section>
const polar = (v, r) => { const a = ((-225 + (v / car.scale) * 270) * Math.PI) / 180; return [110 + Math.cos(a) * r, 82 + Math.sin(a) * r] }
const arc = (a, b, r) => `M${polar(a, r)}A${r} ${r} 0 ${b - a > car.scale / 1.5 ? 1 : 0} 1 ${polar(b, r)}`

function Dial() {
  const needle = useRef(), n = useRef()
  useEffect(() => onFrame(() => { needle.current.setAttribute('transform', `rotate(${-225 + (sim.rpm / car.scale) * 270} 110 82)`); n.current.textContent = Math.round(sim.rpm / 10) * 10 }), [])
  return (
    <>
      <svg viewBox="0 0 220 134" className="dial" aria-hidden="true">
        <path d={arc(0, car.scale, 70)} className="ln" /><path d={arc(REDLINE, car.scale, 67)} className="zone" />
        {Array.from({ length: car.scale / 200 + 1 }, (_, i) => { const v = i * 200, big = i % 5 === 0, [x1, y1] = polar(v, 70), [x2, y2] = polar(v, big ? 61 : 66); return <path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} className={big ? 'ln' : 'ln thin'} /> })}
        {Array.from({ length: car.scale / 1000 + 1 }, (_, i) => { const [x, y] = polar(i * 1000, 51); return <text key={i} x={x} y={y + 4} textAnchor="middle">{i}</text> })}
        <g ref={needle}><path d="M98 82H172" className="needle" /></g><circle cx="110" cy="82" r="4.5" className="hub" />
      </svg>
      <div className="under"><p><b className="big" ref={n}>0</b> rpm</p><span>Limit {REDLINE}</span></div>
    </>
  )
}

function Boost() {
  const bar = useRef(), n = useRef(), t = useRef(), lo = car.turbo ? -0.5 : -1, hi = car.turbo ? 2 : 0.5, step = car.turbo ? 0.1 : 0.05, n10 = Math.round((hi - lo) / step), X = (v) => 14 + ((v - lo) / (hi - lo)) * 228
  useEffect(() => onFrame(() => { const b = sim.boost, x = X(Math.min(0, b)); bar.current.setAttribute('x', x); bar.current.setAttribute('width', Math.max(0.5, X(Math.max(0, b)) - x)); n.current.textContent = (b < -0.004 ? '−' : '') + Math.abs(b).toFixed(2); t.current.textContent = car.turbo ? `Turbo ${Math.round(sim.turbo * 100)} %` : 'No turbo' }), [])
  return (
    <>
      <svg viewBox="0 0 256 44" className="linear" aria-hidden="true">
        <rect ref={bar} y="6" height="13" className="fill" /><path d="M14 20H242" className="ln" />
        {Array.from({ length: n10 + 1 }, (_, i) => <path key={i} d={`M${X(lo + i * step)} 20v${i % 5 ? 4 : 8}`} className={i % 5 ? 'ln thin' : 'ln'} />)}<path d={`M${X(0)} 2V28`} className="ln" />
        {(car.turbo ? [-0.5, 0, 0.5, 1, 1.5, 2] : [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5]).map((v) => <text key={v} x={X(v)} y="41" textAnchor="middle">{v > 0 ? '+' : v < 0 ? '−' : ''}{Math.abs(v).toFixed(car.turbo ? 1 : 2)}</text>)}
      </svg>
      <div className="under"><p><b className="big" ref={n}>0.00</b> bar</p><span ref={t}>Turbo 0 %</span></div>
    </>
  )
}

function Output() {
  const r = useRef()
  useEffect(() => { const b = r.current.querySelectorAll('[data-v]'); return every(70, () => { const v = [Math.round(sim.kw * 1.35962), `${Math.round(sim.kw)} kW`, Math.round(sim.torque), `Load ${Math.round(sim.load * 100)} %`]; b.forEach((e, i) => { e.textContent = v[i] }) }) }, [])
  return <div className="two" ref={r}><div><h3>Power</h3><p><b data-v>0</b> PS</p><small data-v>0 kW</small></div><div><h3>Torque</h3><p><b data-v>0</b> Nm</p><small data-v>Load 0 %</small></div></div>
}

function Firing() {
  const r = useRef()
  useEffect(() => { const u = [...r.current.children]; return onFrame(() => FIRE.forEach((c, i) => { const d = cycle(c - 1), f = flame(d); u[i].style.setProperty('--f', f.toFixed(2)); u[i].style.setProperty('--p', d < 180 && sim.rpm > 0 ? 1 : 0.15) })) }, [])
  return <div className="fire" ref={r} role="img" aria-label={`Firing order ${FIRE.join(', ')}`}>{FIRE.map((c) => <div key={c}><b>{c}</b></div>)}</div>
}

/** [name, rpm, throttle, dyno brake]: the torque preset is held at full throttle against a brake. */
const presets = () => car.presets.map(([n, r], i) => { const rpm = i === 0 ? IDLE : Math.min(r, REDLINE); return [n, rpm, i === 0 ? 0 : i === 1 ? throttleFor(rpm) : 1, i === 2 && r < REDLINE ? r : 0] })
const spark = () => { wake(); if (sim.phase === 'off') { toggleEngine(); startUp(get().voice) } }
function Hold() {
  const s = useRef(), o = useRef(), seg = useRef(), PRESETS = presets()
  useStore((q) => q.map)
  useEffect(() => every(60, () => { o.current.textContent = `${Math.round(sim.hold * 100)} %`; if (document.activeElement !== s.current) s.current.value = sim.hold * 100; const idle = seg.current.firstChild.lastChild; if (idle.textContent !== String(IDLE)) idle.textContent = IDLE; [...seg.current.children].forEach((b, i) => { const [, , v, k] = PRESETS[i]; b.classList.toggle('on', sim.phase !== 'off' && Math.abs(sim.hold - v) < 0.005 && sim.brake === k) }) }))
  const set = (v, brake = 0) => { sim.hold = v; sim.brake = brake; if (v > 0) spark() }
  return (
    <>
      <Sec n="05" title="Throttle hold" note="Slider"><div className="slide"><label htmlFor="hold">Hold</label><input id="hold" ref={s} type="range" min="0" max="100" defaultValue="0" onChange={(e) => set(e.target.value / 100)} onPointerUp={(e) => e.currentTarget.blur()} /><output ref={o} htmlFor="hold">0 %</output></div></Sec>
      <Sec n="06" title="Rpm presets" note="Smooth"><div className="seg" ref={seg}>{PRESETS.map(([n, r, v, k]) => <button key={n} onClick={() => { spark(); set(v, k) }}><span>{n}</span><b>{r}</b></button>)}</div></Sec>
    </>
  )
}

function Accelerator() {
  const phase = useStore((s) => s.phase), voice = useStore((s) => s.voice), sound = useStore((s) => s.sound), pct = useRef(), lvl = useRef(), plate = useRef(), held = useRef(false)
  useEffect(() => onFrame(() => { pct.current.textContent = `${Math.round(sim.throttle * 100)} %`; lvl.current.style.transform = `scaleX(${sim.throttle.toFixed(3)})`; plate.current.style.transform = `rotateX(${(-34 * sim.throttle).toFixed(1)}deg)` }), [])
  const down = () => { wake(); if (sim.phase === 'off') { held.current = true; toggleEngine(); startUp(voice) } else if (sim.phase === 'running') { toggleEngine(); sim.hold = 0; sim.brake = 0 } }
  const up = () => { if (held.current && sim.phase === 'cranking') { sim.script?.stop(); toggleEngine() } held.current = false } // let go too early and it never catches
  const lift = () => { sim.pedal = 0 }
  const key = (f) => (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); f() } }
  return (
    <Sec n="07" title="Engine + accelerator" note={sound ? 'Sound on' : 'Sound off'}>
      <div className="gas">
        <button className="pedal" aria-label="Accelerator, press and hold" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); spark(); sim.pedal = 1 }} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onBlur={lift} onKeyDown={key(() => { spark(); sim.pedal = 1 })} onKeyUp={lift} onContextMenu={(e) => e.preventDefault()}><i ref={plate} /><u /></button>
        <div>
          <button className={`start ${phase}`} onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); down() }} onPointerUp={up} onPointerCancel={up} onKeyDown={key(down)} onKeyUp={up} onContextMenu={(e) => e.preventDefault()}><i />{phase === 'running' ? 'Stop engine' : phase === 'cranking' ? 'Cranking…' : 'Start engine'}</button>
          <small>{phase === 'running' ? 'Press to switch off' : 'Press and hold to crank'}</small>
          <p><b className="big" ref={pct}>0 %</b> throttle</p><div className="lvl"><i ref={lvl} /></div>
        </div>
      </div>
      <div className="seg half">{[...(recordingOf(car.id) ? [['real', 'Real', 'Recorded']] : []), ['street', 'Street', 'Synth'], ['track', 'Track', 'Synth']].map(([k, n, d]) => <button key={k} className={voice === k || (k === 'street' && voice === 'real' && !recordingOf(car.id)) ? 'on' : ''} aria-pressed={voice === k} onClick={() => { wake(); setState({ voice: k, sound: true }) }}><span>{d}</span><b>{n}</b></button>)}</div>
    </Sec>
  )
}

/** The real car: play its clip untouched, and say whose recording it is. */
function Recording() {
  const rec = recordingOf(car.id), [playing, setPlaying] = useState(false), bar = useRef(), state = useRef()
  useEffect(() => every(60, () => { const c = sound.clip; if (bar.current) bar.current.style.transform = `scaleX(${c ? c.time() / c.length : 0})`; if (state.current) state.current.textContent = c ? `${c.time().toFixed(0)} / ${c.length.toFixed(0)} s` : sound.state === 'loading' ? 'Loading' : sound.state === 'real' ? 'Ready' : rec ? 'Real audio' : 'Synth only' }), [rec])
  useEffect(() => () => stopClip(), [])
  if (!rec) return null
  const go = () => { if (playing) return stopClip(); wake(); setState({ sound: true, paused: false }); if (car.clipMap != null) { loadCar(car.id, car.clipMap); setState({ map: car.clipMap }) }
    let tries = 0; const t = setInterval(() => { if (startClip(() => setPlaying(false))) { setPlaying(true); clearInterval(t) } else if (sound.state === 'none' || ++tries > 200) clearInterval(t) }, 60) }
  return (
    <section className="sec real"><header><h2>08 / Real recording</h2><span ref={state}>Real audio</span></header>
      <button className={`start ${playing ? 'running' : ''}`} onClick={go}><i />{playing ? 'Stop the clip' : 'Play original clip'}</button><div className="lvl"><i ref={bar} /></div>
      <p>The untouched recording. The engine follows the revs measured from it.{rec.note && ` ${rec.note}`}</p>
      {rec.credits.map((c) => <p key={c.page} className="credit"><a href={c.page} target="_blank" rel="noreferrer">{c.title}</a> by {c.by}, <a href={c.licenseUrl} target="_blank" rel="noreferrer">{c.license}</a>. {c.changed || 'Trimmed and converted'}.</p>)}
    </section>
  )
}

export default function Left() {
  const open = useStore((s) => s.data); useStore((s) => s.map)
  return (
    <aside className={`panel left ${open ? 'open' : ''}`} aria-label="Gauges and controls">
      <Sec n="01" title="Engine speed" note="×1000 rpm"><Dial /></Sec>
      <Sec n="02" title={car.turbo ? 'Boost' : 'Intake vacuum'} note="Bar, simulated"><Boost /></Sec>
      <Sec n="03" title="Output" note={map.free ? 'Neutral, no load' : 'Approx. dyno curve'}><Output /></Sec>
      <Sec n="04" title="Firing order" note={car.gaps}><Firing /></Sec>
      <Hold /><Accelerator /><Recording />
    </aside>
  )
}
