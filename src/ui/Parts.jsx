import { useEffect, useRef, useState } from 'react'
import { GROUPS } from '../scene/engine.js'
import { onFrame } from '../scene/stage.js'
import { useStore, setState } from '../store.js'

const useLive = (parts) => {
  const root = useRef()
  useEffect(() => {
    if (!root.current) return
    const cells = [...root.current.querySelectorAll('[data-live]')].map((el) => [el, parts.find((p) => p.id === el.dataset.live)]).filter(([, p]) => p?.live); let t = 1
    return onFrame((dt) => { if ((t += dt) < 0.16) return; t = 0; for (const [el, p] of cells) { const v = p.live(); if (el.textContent !== v) el.textContent = v } })
  })
  return root
}

export function PartsPanel({ parts, pieces }) {
  const { selected, isolated, panel } = useStore(), root = useLive(parts), [open, setOpen] = useState({ turbo: true })
  const reveal = isolated || parts.find((p) => p.id === selected)?.group
  useEffect(() => { if (reveal) setOpen((o) => ({ ...o, [reveal]: true })) }, [reveal, selected])
  return (
    <aside className={`parts ${panel ? 'open' : ''}`} ref={root} aria-label="Parts">
      <header><h2>{parts.length} parts, {pieces.toLocaleString('en')} pieces</h2><button className="close" onClick={() => setState({ panel: false })}>Close</button></header>
      {GROUPS.map((g) => {
        const list = parts.filter((p) => p.group === g.id), only = isolated === g.id
        return (
          <details key={g.id} open={!!open[g.id]} onToggle={(e) => { const v = e.currentTarget.open; setOpen((o) => (!!o[g.id] === v ? o : { ...o, [g.id]: v })) }} className={only ? 'only' : ''}>
            <summary>{g.name}<small>{list.length}</small></summary>
            <button className="iso" onClick={() => setState({ isolated: only ? null : g.id })} aria-pressed={only}>{only ? 'Show the whole engine' : 'Show only these'}</button>
            <ul>{list.map((p) => <li key={p.id}><button className={selected === p.id ? 'sel' : ''} onClick={() => setState({ selected: selected === p.id ? null : p.id, panel: false })} onPointerEnter={(e) => e.pointerType === 'mouse' && setState({ hovered: p.id })} onPointerLeave={() => setState({ hovered: null })}>{p.name}<span data-live={p.id} /></button></li>)}</ul>
          </details>
        )
      })}
    </aside>
  )
}

export function Card({ parts }) {
  const selected = useStore((s) => s.selected), isolated = useStore((s) => s.isolated), root = useLive(parts), p = parts.find((q) => q.id === selected)
  if (!p) return null
  const g = GROUPS.find((q) => q.id === p.group)
  return (
    <section className="card" ref={root} aria-live="polite">
      <button className="close" onClick={() => setState({ selected: null })} aria-label="Close part details">Close</button>
      <h2>{p.name}</h2><p>{p.info}</p>
      <dl><div><dt>System</dt><dd>{g.name}</dd></div><div><dt>Pieces</dt><dd>{p.pieces}</dd></div>{p.live && <div><dt>Right now</dt><dd data-live={p.id}>{p.live()}</dd></div>}</dl>
      <button className="iso" onClick={() => setState({ isolated: isolated === g.id ? null : g.id })}>{isolated === g.id ? 'Show the whole engine' : `Show only ${g.name.toLowerCase()}`}</button>
    </section>
  )
}
