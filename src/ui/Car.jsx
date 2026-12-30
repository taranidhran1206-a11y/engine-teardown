import { useEffect, useRef } from 'react'
import { onFrame } from '../scene/stage.js'
import { sim } from '../sim.js'
import { ART } from './carArt.jsx'

const SPOKES = Array.from({ length: 10 }, (_, i) => i * 36)
function Wheel({ x, r, caliper = '#1c62b7' }) {
  return (
    <g transform={`translate(${x} 104)`}>
      <circle r="36" fill="#131415" />
      <circle r="29.500" fill="#2a2c2f" />
      <circle r="17" fill="#6d7175" /><circle r="17" fill="none" stroke="#3b3e41" strokeWidth="2" strokeDasharray="1.5 3" />
      <path d="M-15-12a19 19 0 0 1 9-7l2 5a14 14 0 0 0-7 6z" fill={caliper} />
      <g ref={r}>
        {SPOKES.map((a) => <path key={a} transform={`rotate(${a})`} d={a % 72 ? 'M-1.2 4L-6.5 28.500h3.4L1.2 5z' : 'M1.2 4L6.5 28.500H3.1L-1.2 5z'} fill="#c9cdd1" />)}
        <circle r="28.300" fill="none" stroke="#d9dde0" strokeWidth="1.8" />
        <circle r="5" fill="#33363a" /><circle r="2.4" fill="#c9cdd1" />
      </g>
    </g>
  )
}

const NAMES = { m4: 'BMW M4', gt3: 'Porsche 911 GT3', f488: 'Ferrari 488 GTB', huracan: 'Lamborghini Huracán' }
/** Side view, drawn to each car's real length, height and wheelbase at one shared scale. */
export default function Car({ puff = false, id = 'm4' }) {
  const { wheels, body, paint, over, bay: B, tail, caliper } = ART[id], root = useRef(), smoke = useRef(), a = useRef(), b = useRef(), bay = useRef(), turn = useRef(0), age = useRef([])
  useEffect(() => onFrame((dt) => {
    turn.current += Math.min(9, sim.throttle * 9 * (sim.rpm > 300 ? 1 : 0)) * dt * 57
    for (const r of [a, b]) r.current?.setAttribute('transform', `rotate(${turn.current % 360})`)
    if (bay.current) bay.current.style.opacity = 0.6 + 0.4 * Math.min(1, sim.rpm / 7000)
    if (!puff) return
    // The body shivers with the engine and breathes out behind; harder on the throttle.
    root.current.setAttribute('transform', `translate(0 ${(Math.sin(sim.theta * 0.9) * 0.5 * Math.min(1, sim.rpm / 2500)).toFixed(2)})`)
    ;[...smoke.current.children].forEach((c, i) => { const n = smoke.current.children.length; age.current[i] = ((age.current[i] ?? i / n) + dt * (0.45 + sim.load)) % 1; const t = age.current[i]; c.setAttribute('cx', tail[0] - t * (22 + 46 * sim.load)); c.setAttribute('cy', tail[1] - t * 16 + Math.sin(i * 9) * 5 * t); c.setAttribute('r', 2 + t * 11); c.style.opacity = sim.phase === 'running' ? (1 - t) * (0.16 + 0.3 * sim.load) : 0 })
  }), [puff, tail])
  return (
    <svg className="car" viewBox="-4 -4 490 148" role="img" aria-label={`Side view of a ${NAMES[id]} with the engine position marked`}>
      <defs>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".33" stopColor="#fff" stopOpacity=".06" /><stop offset=".62" stopColor="#000" stopOpacity=".1" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3c454c" /><stop offset=".55" stopColor="#14181b" /><stop offset="1" stopColor="#29313a" /></linearGradient>
        <clipPath id="body"><path d={body} /></clipPath>
      </defs>
      <ellipse cx="240" cy="139" rx="232" ry="4.5" fill="#000" opacity=".32" />
      {puff && <g ref={smoke}>{Array.from({ length: 9 }, (_, i) => <circle key={i} fill="var(--smoke)" opacity="0" />)}</g>}
      <g ref={root}>
        <path d={`M${wheels[0] - 60} 100H${wheels[1] + 46}V124H${wheels[0] - 60}z`} fill="#0c0d0e" />
        <g clipPath="url(#body)"><path d="M-4-4h494v130H-4z" fill="var(--car)" /><path d="M-4-4h494v130H-4z" fill="url(#shade)" />{paint}{wheels.map((x) => <circle key={x} cx={x} cy="105" r="42.500" fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="2.4" />)}</g>
        {over}
      </g>
      <Wheel x={wheels[0]} r={a} caliper={caliper} /><Wheel x={wheels[1]} r={b} caliper={caliper} />
      <g ref={bay}>{B}</g>
    </svg>
  )
}
