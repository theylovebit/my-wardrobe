import { useState } from 'react'
import { bodyRange, type Cut, CUTS, DRESS_ROWS, letterFor, LETTERS, NUMBERS, type Region, REGIONS, type Settings, SHOE_ROWS } from '../sizes'
import { Chip, Sheet } from './bits'

export type Topic = 'clothing' | 'dresses' | 'jeans' | 'shoes'
const TOPICS: { id: Topic; name: string }[] = [
  { id: 'clothing', name: 'Tops and bottoms' },
  { id: 'dresses', name: 'Dresses' },
  { id: 'jeans', name: 'Jeans' },
  { id: 'shoes', name: 'Shoes' },
]
const inCm = (inches: number) => Math.round(inches * 2.54)

export function SizeGuide({ settings, start = 'clothing', onClose }: { settings: Settings; start?: Topic; onClose: () => void }) {
  const [topic, setTopic] = useState<Topic>(start)
  const [cut, setCut] = useState<Cut>(settings.cut ?? 'men')
  return (
    <Sheet title="Size guide" onClose={onClose}>
      <div className="wrap">
        {TOPICS.map((t) => <Chip key={t.id} on={topic === t.id} onClick={() => setTopic(t.id)}>{t.name}</Chip>)}
      </div>
      {(topic === 'clothing' || topic === 'shoes') && (
        <div className="wrap" role="group" aria-label="Whose sizes">
          {CUTS.map((c) => <Chip key={c.id} on={cut === c.id} onClick={() => setCut(c.id)}>{c.name}</Chip>)}
        </div>
      )}
      {topic === 'clothing' && <Clothing cut={cut} body={settings.body ?? {}} />}
      {topic === 'jeans' && <Jeans />}
      {topic === 'shoes' && <Convert key={cut} rows={SHOE_ROWS[cut]} home={settings.region} />}
      {topic === 'dresses' && <Convert key="dresses" rows={DRESS_ROWS} home={settings.region} />}
      <p className="soft small">These are common charts, and brands differ. When the label or the shop says something else, trust that.</p>
    </Sheet>
  )
}

function Answer({ sizes }: { sizes: Record<Region, string> }) {
  return (
    <dl className="answer" role="status">
      {REGIONS.map((r) => <div key={r.id}><dt>{r.name}</dt><dd>{sizes[r.id]}</dd></div>)}
    </dl>
  )
}

function Clothing({ cut, body }: { cut: Cut; body: Record<string, string> }) {
  const mine = (['chest', 'waist'] as const).flatMap((girth) => {
    const letter = body[girth] && letterFor(cut, girth, Number(body[girth]))
    return letter ? [{ girth, letter }] : []
  })
  const [letter, setLetter] = useState(mine[0]?.letter ?? 'M')
  const at = LETTERS.indexOf(letter)
  const fits = (['chest', 'waist', 'hips'] as const).flatMap((girth) => {
    const range = bodyRange(cut, girth, letter)
    return range ? [`${girth} ${range}`] : []
  })
  return (
    <>
      {mine.length > 0 && <p className="note-box">From your measurements: {mine.map((m) => `your ${m.girth} (${body[m.girth]} cm) points to ${m.letter}`).join(', ')}.</p>}
      <div role="group" aria-label="Your size">
        <h3>Tap a size</h3>
        <div className="wrap">{LETTERS.map((l) => <Chip key={l} on={l === letter} onClick={() => setLetter(l)}>{l}</Chip>)}</div>
      </div>
      <Answer sizes={{ EU: NUMBERS[cut].EU[at]!, UK: NUMBERS[cut].UK[at]!, US: NUMBERS[cut].US[at]! }} />
      {fits.length > 0 && <p>Made for a body of about: {fits.join(', ')}.</p>}
      <details>
        <summary>See all sizes</summary>
        <Table head={['Size', ...REGIONS.map((r) => r.name)]} rows={LETTERS.map((l, i) => [l, ...REGIONS.map((r) => NUMBERS[cut][r.id][i]!)])} marked={(row) => row[0] === letter} />
      </details>
    </>
  )
}

function Jeans() {
  const [waist, setWaist] = useState(32)
  return (
    <>
      <p>Jeans often have two numbers, such as W32 L32. W is the waist and L is the inside leg, both in inches. Shops in Europe, the UK and the US all use them.</p>
      <div role="group" aria-label="Waist">
        <h3>Tap a waist size</h3>
        <div className="wrap">{Array.from({ length: 15 }, (_, i) => i + 26).map((w) => <Chip key={w} on={w === waist} onClick={() => setWaist(w)}>W{w}</Chip>)}</div>
      </div>
      <p className="note-box" role="status">W{waist} is a waist of about {inCm(waist)} cm.</p>
      <p>The usual leg lengths are {[30, 32, 34].map((l) => `L${l} (${inCm(l)} cm)`).join(', ')}.</p>
    </>
  )
}

/** One size in all three regions. */
function Convert({ rows, home }: { rows: (Record<Region, string> & { body?: number[] })[]; home: Region }) {
  const [region, setRegion] = useState(home)
  const [size, setSize] = useState<string>()
  // One UK size can cover two European ones.
  const same = rows.filter((r) => r[region] === size)
  const all = (r: Region) => [...new Set(same.map((row) => row[r]))].join(' or ')
  return (
    <>
      <div role="group" aria-label="Size from">
        <h3>Which size do you know?</h3>
        <div className="wrap">{REGIONS.map((r) => <Chip key={r.id} on={r.id === region} onClick={() => { setRegion(r.id); setSize(same[0]?.[r.id]) }}>{r.name}</Chip>)}</div>
      </div>
      <div role="group" aria-label="Your size">
        <h3>Tap your size</h3>
        <div className="wrap">{[...new Set(rows.map((r) => r[region]))].map((s) => <Chip key={s} on={s === size} onClick={() => setSize(s)}>{s}</Chip>)}</div>
      </div>
      {same.length > 0 && <Answer sizes={{ EU: all('EU'), UK: all('UK'), US: all('US') }} />}
      {same[0]?.body && <p>Made for a body of about: chest {same[0].body[0]} cm, waist {same[0].body[1]} cm, hips {same[0].body[2]} cm.</p>}
      <details>
        <summary>See all sizes</summary>
        <Table head={REGIONS.map((r) => r.name)} rows={rows.map((row) => REGIONS.map((r) => row[r.id]))} marked={(row) => same.some((s) => s.EU === row[0])} />
      </details>
    </>
  )
}

function Table({ head, rows, marked }: { head: string[]; rows: string[][]; marked: (row: string[]) => boolean }) {
  return (
    <table>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.join()} className={marked(row) ? 'mine' : undefined}>{row.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
    </table>
  )
}
