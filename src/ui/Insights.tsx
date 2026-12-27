import { useMemo, useState } from 'react'
import { dayKey, dayName } from '../calendar'
import { shade } from '../drawings'
import { byColor, mostWorn, waiting, wornLately } from '../insights'
import type { Item } from '../wardrobe'
import { timesText, wornPieces } from '../worn'
import { Drawn } from './bits'
import { PieceGrid } from './Cards'
import type { WardrobeData } from './data'
import { useItemColors } from './useColors'

const SHOWN = 4

/** What the wardrobe looks like from a distance: what is worn a lot, what waits for a turn, and the colors. */
export function Insights({ data, owned, onOpen }: { data: WardrobeData; owned: Item[]; onOpen: (id: string) => void }) {
  const { types, wears } = data
  const today = dayKey(new Date())
  const worn = useMemo(() => wornPieces(wears), [wears])
  const colors = byColor(owned, useItemColors(owned)())
  const [picked, setPicked] = useState<string>()
  const group = colors.find((c) => c.color === picked)
  const most = mostWorn(owned, worn, SHOWN)
  const idle = waiting(owned, worn, today, SHOWN)
  const lately = wornLately(owned, wears, today)
  const largest = colors[0]?.items.length ?? 1

  return (
    <div className="insights">
      <section aria-label="What you wear most">
        <h2>What you wear most</h2>
        {most.length ? (
          <>
            <p className="soft">You wore {lately} of your {owned.length} pieces in the last 30 days.</p>
            <PieceGrid shown={most} types={types} inOrder note={(i) => timesText(worn.get(i.id))} onOpen={onOpen} />
          </>
        ) : (
          <div className="center">
            <Drawn pieces={['jacket', 'tee', 'sneakers']} />
            <p className="soft">Press “I’m wearing this” on Today when you wear a fit. Your favorites show up here by themselves.</p>
          </div>
        )}
      </section>
      {most.length > 0 && idle.length > 0 && (
        <section aria-label="Give these a turn">
          <h2>Give these a turn</h2>
          <p className="soft">Right for this time of year, and not worn for a while. Open one to build a fit with it.</p>
          <PieceGrid shown={idle} types={types} inOrder note={(i) => (worn.has(i.id) ? `Last worn ${dayName(worn.get(i.id)!.last, today)}` : 'Not worn yet')} onOpen={onOpen} />
        </section>
      )}
      {colors.length > 0 && (
        <section aria-label="Your colors">
          <h2>Your colors</h2>
          <p className="soft">Tap a color to see its pieces.</p>
          <ul className="bars">
            {colors.map(({ color, items }) => (
              <li key={color}>
                <button aria-label={`${color}: ${items.length === 1 ? '1 piece' : `${items.length} pieces`}`} aria-pressed={color === group?.color} onClick={() => setPicked(color === picked ? undefined : color)}>
                  <i className="swatch" style={{ background: shade(color) }} />
                  <span>{color}</span>
                  <span className="track"><i style={{ width: `${(items.length / largest) * 100}%` }} /></span>
                  <b>{items.length}</b>
                </button>
              </li>
            ))}
          </ul>
          {group && <PieceGrid key={group.color} shown={group.items} types={types} inOrder onOpen={onOpen} />}
        </section>
      )}
    </div>
  )
}
