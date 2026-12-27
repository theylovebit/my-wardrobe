import { MEASURES } from '../sizes'

const TOP = 40
const FLOOR = 562
const HALF = 'M262 104V122C274 130 300 128 314 142 328 160 330 210 336 250 340 280 344 305 342 322 340 336 328 334 328 322 324 290 318 262 312 236 308 214 306 196 304 184 300 206 296 222 296 240 298 262 306 280 306 304 306 350 298 400 292 440 288 480 288 520 288 544 300 550 306 556 304 562H266C266 540 268 500 268 450 266 400 264 350 262 318Z'
/** Where each measurement is taken, the line to its name, and where that stands. */
const PLACES: { id: string; name: string; on: string; line: string; x: number; y: number }[] = [
  { id: 'neck', name: 'Neck', on: 'M249 116H275', line: 'M279 116H380', x: 386, y: 121 },
  { id: 'chest', name: 'Chest', on: 'M220 184H304', line: 'M308 184H380', x: 386, y: 189 },
  { id: 'waist', name: 'Waist', on: 'M228 240H296', line: 'M300 240H380', x: 386, y: 245 },
  { id: 'hips', name: 'Hips', on: 'M218 304H306', line: 'M310 304H380', x: 386, y: 309 },
  { id: 'leg', name: 'Leg', on: 'M268 322V544', line: 'M272 432H380', x: 386, y: 437 },
  { id: 'foot', name: 'Foot', on: 'M266 562H304', line: 'M308 560H380', x: 386, y: 565 },
  { id: 'arm', name: 'Arm', on: 'M208 146C196 180 192 260 184 318', line: 'M192 240H164', x: 84, y: 245 },
]

/** A figure beside a ruler, with the measurements that are filled in. The ruler fits the person's height. */
export function Figure({ body }: { body: Record<string, string> }) {
  const height = Number(body.height) || 0
  const scale = (FLOOR - TOP) / (height || 175)
  const marks = Array.from({ length: 60 }, (_, i) => ({ cm: i * 5, y: FLOOR - i * 5 * scale })).filter((m) => m.y > 24)
  const shown = PLACES.filter((p) => body[p.id])
  const said = MEASURES.filter((m) => body[m.id]).map((m) => `${m.name} ${body[m.id]} cm`).join(', ')
  return (
    <div className="figure">
      <svg viewBox="0 0 520 590" role="img" aria-label={`Your measurements: ${said || 'nothing yet'}`}>
        <rect className="ruler" x="26" y="18" width="46" height="548" rx="10" />
        <path className="ticks" d={marks.map(({ cm, y }) => `M72 ${y.toFixed(1)}H${cm % 20 === 0 ? 54 : cm % 10 === 0 ? 60 : 64}`).join('')} />
        {height > 0 && marks.filter((m) => m.cm && m.cm % 20 === 0).map((m) => <text key={m.cm} className="cm" x="31" y={m.y + 4}>{m.cm}</text>)}
        <g className="someone">
          <path d={HALF} />
          <path d={HALF} transform="translate(524 0) scale(-1 1)" />
          <rect x="249" y="92" width="26" height="36" rx="8" />
          <ellipse cx="262" cy="72" rx="25" ry="32" />
        </g>
        {height > 0 && (
          <>
            <path className="taken" strokeDasharray="2 7" d="M76 40H262" />
            <text x="92" y="28">Height <tspan>{body.height}</tspan></text>
          </>
        )}
        {shown.map((p) => (
          <g key={p.id}>
            <path className="taken" d={p.on} />
            <path className="to" d={p.line} />
            <text x={p.x} y={p.y}>{p.name} <tspan>{body[p.id]}</tspan></text>
          </g>
        ))}
      </svg>
    </div>
  )
}
