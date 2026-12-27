import { goesWith } from '../matches'
import type { Outfit } from '../outfit'
import { findType, type Item } from '../wardrobe'
import { Picture, pictureOf } from './bits'
import { FitGrid, tint } from './Cards'
import type { WardrobeData } from './data'
import { useItemColors } from './useColors'

/** A row of small pieces to tap. */
export function PieceRow({ pieces, data, label, onPick }: { pieces: Item[]; data: WardrobeData; /** What a tap does with a piece. */ label: (i: Item) => string; onPick: (i: Item) => void }) {
  return (
    <div className="row picks small-picks">
      {pieces.map((i) => (
        <button key={i.id} className="pick" aria-label={label(i)} onClick={() => onPick(i)}>
          <span className="pic" style={{ background: tint(i.id) }}><Picture {...pictureOf(i, findType(data.types, i.kind))} /></span>
          <span className="clamp">{i.name}</span>
        </button>
      ))}
    </div>
  )
}

export function FitsOf({ title, fits, data, onFit }: { title: string; fits: Outfit[]; data: WardrobeData; onFit: (id: string) => void }) {
  if (!fits.length) return null
  return (
    <section className="itsfits">
      <h3>{title}</h3>
      <FitGrid fits={fits} posts={data.posts} items={data.items!} types={data.types} onOpen={onFit} />
    </section>
  )
}

/** Below a piece: what to wear with it. */
export function GoesWell({ item, data, onPair }: { item: Item; data: WardrobeData; /** Starts a fit with both. */ onPair: (other: Item) => void }) {
  const items = data.items!
  const colors = useItemColors(items)
  const good = goesWith(item, items, data.types, { colors: colors() })
  if (!good.length) return null
  return (
    <section>
      <h3>Goes well with</h3>
      <p className="soft small">Tap one to start a fit with both.</p>
      <PieceRow pieces={good} data={data} label={(i) => `Start a fit with ${i.name}`} onPick={onPair} />
    </section>
  )
}
