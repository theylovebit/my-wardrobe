import { type ReactNode, useState } from 'react'
import type { ClothingType, Item } from '../wardrobe'
import { Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import { type Action, Menu } from './Menu'

interface Props {
  item: Item
  type: ClothingType
  /** Names of the outfits it is part of. */
  outfits?: string[]
  onBuild: () => void
  /** What the main button says. */
  build?: string
  /** More to know about it, below its details. */
  facts?: [string, ReactNode][]
  onClose: () => void
  onEdit: () => void
  onFavorite: () => Promise<unknown>
  /** What the heart means here. */
  favorite?: string
  /** What the three dots offer. */
  actions: Action[]
  worn?: string
  children?: ReactNode
  /** Goes below everything else, over the whole width. */
  below?: ReactNode
}

export function ItemSheet({ item, type, outfits = [], onBuild, build = 'Build a fit with this', facts = [], below, onClose, onEdit, onFavorite, favorite = 'Favorite', actions, worn, children }: Props) {
  const [problem, setProblem] = useState('')

  return (
    <Sheet
      title={item.name}
      onClose={onClose}
      action={
        <>
          <button className="icon heart" aria-label={favorite} title={favorite} aria-pressed={!!item.favorite} onClick={() => onFavorite().catch((e) => setProblem(messageOf(e)))}><Icon name="heart" /></button>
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
        {facts.map(([k, v]) => (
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
        <button className="main" onClick={onBuild}><Icon name="plus" />{build}</button>
      </div>
      </div>
      </div>
      {below}
    </Sheet>
  )
}
