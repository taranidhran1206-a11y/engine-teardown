import { useEffect, useRef } from 'react'
import { onFrame } from '../scene/stage.js'
import { sim } from '../sim.js'
import { CARS } from '../cars.js'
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

const Defs = ({ id, body }) => (
  <defs>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".33" stopColor="#fff" stopOpacity=".06" /><stop offset=".62" stopColor="#000" stopOpacity=".1" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3c454c" /><stop offset=".55" stopColor="#14181b" /><stop offset="1" stopColor="#29313a" /></linearGradient>
    <clipPath id={`body-${id}`}><path d={body} /></clipPath>
  </defs>
)
const Shell = ({ id, wheels, paint }) => <g clipPath={`url(#body-${id})`}><path d="M-4-12h494v138H-4z" fill="var(--car)" /><path d="M-4-12h494v138H-4z" fill="url(#shade)" />{paint}{wheels.map((x) => <circle key={x} cx={x} cy="105" r="42.500" fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="2.4" />)}</g>

/** The same drawing, parked: for the garage. */
export function CarStill({ id, color }) {
  const { wheels, body, paint, over, caliper } = ART[id]
  return (
    <svg className="car" viewBox="-4 -12 490 156" style={{ '--car': color }} aria-hidden="true">
      <Defs id={id} body={body} /><ellipse cx="240" cy="139" rx="232" ry="4.5" fill="#000" opacity=".28" />
      <path d={`M${wheels[0] - 60} 100H${wheels[1] + 46}V124H${wheels[0] - 60}z`} fill="#0c0d0e" /><Shell id={id} wheels={wheels} paint={paint} />{over}
      {wheels.map((x) => <Wheel key={x} x={x} caliper={caliper} />)}
    </svg>
  )
}

/** Side view, drawn to each car's real length, height and wheelbase at one shared scale. */
export default function Car({ puff = false, id = 'm4' }) {
  const { wheels, body, paint, over, bay: B, tail, caliper } = ART[id], root = useRef(), smoke = useRef(), fire = useRef(), a = useRef(), b = useRef(), bay = useRef(), turn = useRef(0), age = useRef([])
  useEffect(() => onFrame((dt) => {
    turn.current += Math.min(9, sim.throttle * 9 * (sim.rpm > 300 ? 1 : 0)) * dt * 57
    for (const r of [a, b]) r.current?.setAttribute('transform', `rotate(${turn.current % 360})`)
    if (bay.current) bay.current.style.opacity = 0.6 + 0.4 * Math.min(1, sim.rpm / 7000)
    if (!puff) return
    fire.current.setAttribute('opacity', sim.spray.toFixed(2)); if (sim.spray) fire.current.setAttribute('transform', `translate(${tail[0] + 5} ${tail[1]}) scale(${(0.75 + Math.random() * 0.45).toFixed(2)} ${(0.8 + Math.random() * 0.4).toFixed(2)})`)
    // The body shivers with the engine and breathes out behind; harder on the throttle.
    root.current.setAttribute('transform', `translate(0 ${(Math.sin(sim.theta * 0.9) * 0.5 * Math.min(1, sim.rpm / 2500)).toFixed(2)})`)
    ;[...smoke.current.children].forEach((c, i) => { const n = smoke.current.children.length; age.current[i] = ((age.current[i] ?? i / n) + dt * (0.45 + sim.load)) % 1; const t = age.current[i]; c.setAttribute('cx', tail[0] - t * (22 + 46 * sim.load)); c.setAttribute('cy', tail[1] - t * 16 + Math.sin(i * 9) * 5 * t); c.setAttribute('r', 2 + t * 11); c.style.opacity = sim.phase === 'running' ? (1 - t) * (0.16 + 0.3 * sim.load) : 0 })
  }), [puff, tail])
  return (
    <svg className="car" viewBox="-4 -12 490 156" role="img" aria-label={`Side view of a ${CARS[id].model} with the engine position marked`}>
      <Defs id={id} body={body} />
      <ellipse cx="240" cy="139" rx="232" ry="4.5" fill="#000" opacity=".32" />
      {puff && <g ref={fire} opacity="0" transform={`translate(${tail[0] + 5} ${tail[1]})`}><path d="M0-5C-16-9-34-6-62 1C-34 7-16 9 0 5Z" fill="#2f8dff" opacity=".75" /><path d="M0-3C-10-5-22-3-38 0C-22 4-10 5 0 3Z" fill="#dff1ff" /></g>}
      {puff && <g ref={smoke}>{Array.from({ length: 9 }, (_, i) => <circle key={i} fill="var(--smoke)" opacity="0" />)}</g>}
      <g ref={root}>
        <path d={`M${wheels[0] - 60} 100H${wheels[1] + 46}V124H${wheels[0] - 60}z`} fill="#0c0d0e" />
        <Shell id={id} wheels={wheels} paint={paint} />
        {over}
      </g>
      <Wheel x={wheels[0]} r={a} caliper={caliper} /><Wheel x={wheels[1]} r={b} caliper={caliper} />
      <g ref={bay}>{B}</g>
    </svg>
  )
}
