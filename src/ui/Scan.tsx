import { layOut, type Outfit, STAGE } from '../outfit'
import type { ClothingType, Item } from '../wardrobe'
import { Flat } from './Flat'

interface Props {
  outfit: Outfit
  outfits: Outfit[]
  items: Item[]
  types: ClothingType[]
  frontOff: boolean
  shownId?: string
  onShow: (id?: string) => void
}

/** A fit whose pieces can be tapped or pointed at. What a piece is pops up beside it, like a scanner in a game. */
export function ScanFit({ outfit, outfits, items, types, frontOff, shownId, onShow }: Props) {
  const spot = layOut(outfit.pieces, items, types, frontOff).find((p) => p.item.id === shownId)
  const x = spot && (spot.x + spot.w / 2) / STAGE.width
  const y = spot && (spot.y + Math.min(spot.h, spot.w * 1.2) / 2) / STAGE.height
  // The panel goes to the side with more room.
  const right = x !== undefined && x <= 0.5
  return (
    <div
      className="big tall scan"
      onPointerLeave={(e) => e.pointerType === 'mouse' && onShow(undefined)}
      onClick={(e) => !(e.target as Element).closest('button') && onShow(undefined)}
    >
      <Flat pieces={outfit.pieces} items={items} types={types} frontOff={frontOff} shownId={shownId} onShow={onShow}>
        {spot && <i key={shownId} className={right ? 'beam' : 'beam left'} style={{ top: `${y! * 100}%`, ...(right ? { left: `${x! * 100}%`, right: 0 } : { left: 0, right: `${(1 - x!) * 100}%` }) }} />}
      </Flat>
      {spot && (
        <Panel
          key={spot.item.id}
          item={spot.item}
          type={spot.type}
          future={outfit.future}
          fits={outfits.filter((o) => o.pieces.includes(spot.item.id)).length}
          style={{ [right ? 'right' : 'left']: 8, ...(y! < 0.5 ? { top: `max(8px, calc(16px + (100% - 32px) * ${y!} - 40px))` } : { bottom: `max(8px, calc(16px + (100% - 32px) * ${1 - y!} - 40px))` }) }}
        />
      )}
    </div>
  )
}

function Panel({ item, type, future, fits, style }: { item: Item; type: ClothingType; future: boolean; fits: number; style: React.CSSProperties }) {
  const rows = [['Type', type.name], ...Object.entries(item.details), ['In fits', String(fits)]]
  return (
    <div className="readout" role="status" style={style}>
      <strong>{item.name}</strong>
      {future && <span className={item.owned ? 'tag' : 'tag new'}>{item.owned ? 'From your wardrobe' : 'Not owned yet'}</span>}
      <dl>
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        {item.to_buy && <div><dt>To buy</dt><dd>On your list</dd></div>}
      </dl>
    </div>
  )
}
