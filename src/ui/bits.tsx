import { type ReactNode, useEffect, useRef } from 'react'
import { drawing } from '../drawings'
import type { ClothingType, Item } from '../wardrobe'

const ICONS = {
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 1.5V3M12 21v1.5M1.5 12H3M21 12h1.5M4.5 4.5l1 1M18.5 18.5l1 1M19.5 4.5l-1 1M5.5 18.5l-1 1',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.500Z',
  close: 'M6 6L18 18M18 6L6 18',
  out: 'M10 4H5V20H10M15 8L19 12 15 16M19 12H9',
}
export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

/** The photo of a piece, or a drawing until it has one. */
export function Picture({ url, type, color }: { url?: string; type: ClothingType; color?: string }) {
  if (url) return <img src={url} alt="" loading="lazy" decoding="async" />
  return <span className="drawn" dangerouslySetInnerHTML={{ __html: drawing(type.id, type.slot, color) }} />
}
export const pictureOf = (item: Item, type: ClothingType) => ({ url: item.photoUrl, type, color: item.details.Color })

export function Chip({ on, ...rest }: { on?: boolean; children: ReactNode; onClick: () => void }) {
  return <button type="button" className="chip" aria-pressed={on} {...rest} />
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        // File pickers also send "cancel", and that must not close the sheet.
        if (e.target !== ref.current) return
        e.preventDefault()
        onClose()
      }}
    >
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export const messageOf = (e: unknown) => (navigator.onLine ? (e instanceof Error || (e && typeof e === 'object' && 'message' in e) ? String((e as Error).message) : 'Something went wrong') : 'You are offline. Try again when you are back online.')
