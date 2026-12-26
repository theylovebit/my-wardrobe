import { type ReactNode, useState } from 'react'
import type { ClothingType, Item } from '../wardrobe'
import { Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import { type Action, Menu } from './Menu'

interface Props {
  item: Item
  type: ClothingType
  /** Names of the outfits it is part of. */
  outfits: string[]
  onBuild: () => void
  onClose: () => void
  onEdit: () => void
  onFavorite: () => Promise<unknown>
  /** What the three dots offer. */
  actions: Action[]
  worn?: string
  children?: ReactNode
}

export function ItemSheet({ item, type, outfits, onBuild, onClose, onEdit, onFavorite, actions, worn, children }: Props) {
  const [problem, setProblem] = useState('')

  return (
    <Sheet
      title={item.name}
      onClose={onClose}
      action={
        <>
          <button className="icon heart" aria-label="Favorite" aria-pressed={!!item.favorite} onClick={() => onFavorite().catch((e) => setProblem(messageOf(e)))}><Icon name="heart" /></button>
          <Menu actions={actions} />
        </>
      }
    >
      <div className="split">
      <div className="big"><Picture {...pictureOf(item, type)} /></div>
      <div className="stack">
      <dl className="facts">
        <dt>Type</dt>
        <dd>{type.name}</dd>
        {Object.entries(item.details).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {worn && (
          <>
            <dt>Worn</dt>
            <dd>{worn}</dd>
          </>
        )}
        {outfits.length > 0 && (
          <>
            <dt>Outfits</dt>
            <dd>{outfits.join(', ')}</dd>
          </>
        )}
      </dl>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns">
        {children && <div className="wide more">{children}</div>}
        <button className="quiet" onClick={onEdit}><Icon name="pencil" />Edit</button>
        <button className="main" onClick={onBuild}><Icon name="plus" />Build a fit with this</button>
      </div>
      </div>
      </div>
    </Sheet>
  )
}
