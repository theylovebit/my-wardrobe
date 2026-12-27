import { type ReactNode, useEffect, useRef, useState } from 'react'
import { drawing } from '../drawings'
import { BUILT_IN_TYPES, type ClothingType, findType, type Item } from '../wardrobe'
import { calm } from '../theme'
import { useBack } from './useBack'

const ICONS = {
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.5 20.5Q5 15 12 15T19.5 20.5',
  heart: 'M12 20.5L4 12.5A5 5 0 0 1 12 6.5A5 5 0 0 1 20 12.5Z',
  gear: 'M4 7H13M17 7H20M4 17H7M11 17H20M15 5A2 2 0 1 0 15 9A2 2 0 1 0 15 5M9 15A2 2 0 1 0 9 19A2 2 0 1 0 9 15',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M19.5 12H21.5M5.3 5.3L6.7 6.7M17.3 17.3L18.7 18.7M5.3 18.7L6.7 17.3M17.3 6.7L18.7 5.3',
  cloud: 'M7 18.5A4.2 4.2 0 0 1 6.6 10.1 5.8 5.8 0 0 1 17.8 9.6 4.5 4.5 0 0 1 17.5 18.5Z',
  fog: 'M7 14A4 4 0 0 1 6.7 6.6 5.6 5.6 0 0 1 17.4 6.2 4 4 0 0 1 17.2 14ZM5 17.5H19M8 21H16',
  rain: 'M7 14.5A4 4 0 0 1 6.7 7 5.6 5.6 0 0 1 17.4 6.6 4 4 0 0 1 17.2 14.5ZM8.5 17.5L7.5 20.5M12.5 17.5L11.5 20.5M16.5 17.5L15.5 20.5',
  snow: 'M7 14.5A4 4 0 0 1 6.7 7 5.6 5.6 0 0 1 17.4 6.6 4 4 0 0 1 17.2 14.5ZM8 18V18.1M12 20.5V20.6M16 18V18.1',
  storm: 'M7 14.5A4 4 0 0 1 6.7 7 5.6 5.6 0 0 1 17.4 6.6 4 4 0 0 1 17.2 14.5ZM12.8 13L10.5 17.5H13.5L11.5 21.5',
  download: 'M12 4V15.5M7 10.5L12 15.5 17 10.5M4.5 20H19.5',
  hanger: 'M12 8a2 2 0 1 1 2-2c0 1.5-2 1.5-2 3L3 16c-1 1-.5 3 1 3h16c1.5 0 2-2 1-3L12 9',
  shirt: 'M8 3L3 6 1.5 11 5 12V21H19V12L22.5 11 21 6 16 3Q12 7 8 3Z',
  plus: 'M12 5V19M5 12H19',
  minus: 'M5 12H19',
  zoomin: 'M17 10.5A6.5 6.5 0 1 1 4 10.5A6.5 6.5 0 1 1 17 10.5M15.2 15.2L20 20M10.5 7.8V13.2M7.8 10.5H13.2',
  zoomout: 'M17 10.5A6.5 6.5 0 1 1 4 10.5A6.5 6.5 0 1 1 17 10.5M15.2 15.2L20 20M7.8 10.5H13.2',
  star: 'M12 3L14 10 21 12 14 14 12 21 10 14 3 12 10 10Z',
  bulb: 'M9.5 18.5H14.5M10.5 21.5H13.5M8.5 15.5Q8.5 13.5 7.2 12.3A6 6 0 1 1 16.8 12.3Q15.5 13.5 15.5 15.5Z',
  bag: 'M5 8H19L20 21H4ZM8.5 8Q8.5 3 12 3T15.5 8',
  down: 'M7 10L12 15 17 10',
  cake: 'M4 20.5H20V12H4ZM4 16Q6.7 18 9.3 16T14.7 16 20 16M8 12V8.5M12 12V8.5M16 12V8.5M8 5.5V5.4M12 5.5V5.4M16 5.5V5.4',
  flag: 'M6 21V4M6 4.5H18L15.5 8.5 18 12.5H6',
  check: 'M5 12.5L10 17.5 19 7',
  front: 'M4 4H15V15H4ZM18.5 9H20V20H9V18.5',
  behind: 'M9 9H20V20H9ZM5.5 15H4V4H15V5.5',
  left: 'M4 4V9H9M4.6 9A8 8 0 1 1 4 13.5',
  right: 'M20 4V9H15M19.4 9A8 8 0 1 0 20 13.5',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  pencil: 'M4 20L5 15.5 16.5 4 20 7.5 8.5 19ZM13.5 7L17 10.5',
  people: 'M9 5a3.4 3.4 0 1 0 0 6.8A3.4 3.4 0 0 0 9 5M2.5 19.5Q3 14.5 9 14.5T15.5 19.5M15.5 5.4a3.4 3.4 0 0 1 0 6M18 14.9Q21.2 15.8 21.5 19.5',
  mark: 'M6.5 4H17.5V20.5L12 16 6.5 20.5Z',
  pin: 'M9 3.5H15L14.5 10 18 14H6L9.5 10ZM12 14V21',
  ruler: 'M2 8H22V16H2ZM6 8V11M10 8V12.5M14 8V11M18 8V12.5',
  lock: 'M6 11H18V20.5H6ZM8.5 11V8A3.5 3.5 0 0 1 15.5 8V11',
  globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M3.5 12H20.5M12 3.5Q7.5 8 7.5 12T12 20.5Q16.5 16 16.5 12T12 3.5',
  bell: 'M6 17V11A6 6 0 0 1 18 11V17L20 18.5H4ZM10 21.2H14',
  close: 'M6 6L18 18M18 6L6 18',
  camera: 'M3 8H7.5L9 5.5H15L16.5 8H21V19H3ZM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6',
  photos: 'M7 7H21V19H7ZM3.5 15.5V3.5H17.5M7.5 17L12 12.5 15 15.5 17 13.5 20.5 17',
  paste: 'M8.5 5H5V21H19V5H15.5M8.5 3H15.5V7H8.5Z',
  brush: 'M20.5 3.5L10.5 13.5M8 13.5Q12 14.5 11 18T3.5 20.5Q5.5 19 5.5 16.5T8 13.5Z',
  move: 'M12 3V21M3 12H21M9.5 5.5L12 3 14.5 5.5M9.5 18.5L12 21 14.5 18.5M5.5 9.5L3 12 5.5 14.5M18.5 9.5L21 12 18.5 14.5',
  shuffle: 'M3 7H7L16 17H21M3 17H7L9.5 14.2M13.5 9.8L16 7H21M18.5 4.5L21 7 18.5 9.5M18.5 14.5L21 17 18.5 19.5',
  calendar: 'M4 6H20V20.5H4ZM4 10.5H20M8.5 3V7.5M15.5 3V7.5',
  chat: 'M4 5H20V16H11L6.5 20V16H4Z',
  share: 'M12 15V3.5M8 7.5L12 3.5 16 7.5M8 10H5.5V20.5H18.5V10H16',
  send: 'M3.5 11.5L20.5 3.5 14.5 20.5 11 13.5ZM11 13.5L20.5 3.5',
  palette: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2-1 1.6-2.2-.6-1.8.4-3.1 2.2-3.1H18c1.6 0 2.5-1.2 2.5-3C20.5 7 16.7 3.5 12 3.5M8 12h.01M10 8h.01M14.5 8h.01',
  back: 'M15 5L8 12L15 19',
  forward: 'M9 5L16 12L9 19',
  folder: 'M3.5 6H10L12 8.5H20.5V19H3.5Z',
  filter: 'M4 6H20M7 12H17M10 18H14',
  help: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M9.4 9.6A2.7 2.7 0 1 1 13.2 12Q12 12.6 12 14M12 16.8V16.9',
}
export type IconName = keyof typeof ICONS
/** A steady number for an id, so a tile keeps the same color and height. */
export const hue = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0)

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

/** The photo of a piece, or a drawing until it has one. */
export function Picture({ url, type, color, align = 'center' }: { url?: string; type: ClothingType; color?: string; align?: 'top' | 'center' | 'bottom' }) {
  if (url) return <img src={url} alt="" loading="lazy" decoding="async" style={{ objectPosition: align }} />
  return <span className="drawn" dangerouslySetInnerHTML={{ __html: drawing(type.id, type.slot, color, align) }} />
}
export const pictureOf = (item: Item, type: ClothingType) => ({ url: item.photoUrl, type, color: item.details.Color })

const DRAWN_COLORS = ['Denim', 'Yellow', 'Red']
/** Three drawn pieces on colored cards, for pages that have nothing to show yet. The middle one lies on top. */
export function Drawn({ pieces }: { pieces: [string, string, string] }) {
  return (
    <div className="fan" aria-hidden="true">
      {pieces.map((id, n) => <span key={id} dangerouslySetInnerHTML={{ __html: drawing(id, findType(BUILT_IN_TYPES, id).slot, DRAWN_COLORS[n]) }} />)}
    </div>
  )
}

export function Chip({ on, ...rest }: { on?: boolean; children: ReactNode; onClick: () => void }) {
  return <button type="button" className="chip" aria-pressed={on} {...rest} />
}

interface SheetProps {
  title: string
  /** Stands at the top in place of the title. */
  head?: ReactNode
  className?: string
  action?: ReactNode
  /** Fills the whole phone screen, and most of a computer's. */
  full?: boolean
  /** Gives false to keep the sheet open, for example to ask about unsaved changes first. */
  guard?: () => boolean
  /** Whether something changed that would be lost. Typed text counts without this. */
  changed?: boolean
  onClose: () => void
  children: ReactNode
}
/** Keeps the page where it is while a shorter tab opens. Without this, the browser jumps up. */
export function keepPlace() {
  const page = document.querySelector<HTMLElement>('.page')
  if (!page) return
  const box = page.getBoundingClientRect()
  const below = document.documentElement.scrollHeight - (box.bottom + scrollY)
  page.style.minHeight = scrollY > 0 ? `${Math.ceil(innerHeight - box.top - below)}px` : ''
}

/** The pages that say how data is handled. They can be read without signing in. */
export const Legal = () => (
  <p className="soft small"><a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy</a> and <a href={`${import.meta.env.BASE_URL}terms.html`}>terms</a></p>
)

type Field = HTMLInputElement | HTMLTextAreaElement

export function Sheet({ title, head, className, action, full, guard, changed, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  /** What was in each field before someone typed in it. */
  const typed = useRef(new Map<Field, string>())
  /** Whether a press began outside the sheet, so that marking text and letting go outside does not close it. */
  const outside = useRef(false)
  const [asking, setAsking] = useState(false)
  const leaving = useRef(false)
  /** Lets the sheet slide away first. A sheet that stays open, for example to ask something, comes back. */
  function leave() {
    if (leaving.current) return
    if (guard && !guard()) return false
    if (!guard && (changed || [...typed.current].some(([field, before]) => field.isConnected && field.value !== before))) {
      setAsking(true)
      return false
    }
    if (calm()) return onClose()
    leaving.current = true
    const timing = { duration: 160, easing: 'ease-in', fill: 'forwards' } as const
    const all = [
      ref.current!.animate({ opacity: 0, transform: 'translateY(40px)' }, timing),
      ref.current!.animate({ opacity: 0 }, { ...timing, pseudoElement: '::backdrop' }),
    ]
    setTimeout(() => {
      onClose()
      setTimeout(() => {
        all.forEach((a) => a.cancel())
        leaving.current = false
      }, 100)
    }, timing.duration)
  }
  useBack(leave)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    const press = (e: Event) => {
      const { clientX: x, clientY: y } = e as PointerEvent
      const box = dialog.getBoundingClientRect()
      // An open menu closes first, and the sheet stays.
      outside.current = e.target === dialog && !document.querySelector('.menu') && (x < box.left || x > box.right || y < box.top || y > box.bottom)
    }
    addEventListener('pointerdown', press, true)
    return () => {
      removeEventListener('pointerdown', press, true)
      dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current && outside.current) leave()
        outside.current = false
      }}
      onFocus={(e) => {
        const field = e.target as Element as Field
        if (field.matches('textarea, input:not([type=file], [type=search], [type=range])') && !typed.current.has(field)) typed.current.set(field, field.value)
      }}
      onCancel={(e) => {
        // File pickers also send "cancel", and that must not close the sheet.
        if (e.target !== ref.current) return
        e.preventDefault()
        leave()
      }}
    >
      <div className={['sheet', full && 'full', className].filter(Boolean).join(' ')}>
        <header>
          {head ?? <h2>{title}</h2>}
          {action}
          <button type="button" className="icon" aria-label="Close" onClick={leave}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
      {asking && (
        <Sheet title="Leave without saving?" onClose={() => setAsking(false)}>
          <p>What you changed here will be lost.</p>
          <div className="btns">
            <button type="button" className="quiet" onClick={onClose}>Leave</button>
            <button type="button" className="main" onClick={() => setAsking(false)}>Keep editing</button>
          </div>
        </Sheet>
      )}
    </dialog>
  )
}

export function messageOf(e: unknown): string {
  if (!navigator.onLine) return 'You are offline. Try again when you are back online.'
  const text = e && typeof e === 'object' && 'message' in e ? String(e.message) : 'Something went wrong.'
  // What Chrome, Firefox and Safari say when nothing answers.
  return /failed to fetch|networkerror|load failed/i.test(text) ? 'The connection is too weak right now.' : text
}
