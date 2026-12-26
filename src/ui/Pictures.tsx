import { type RefObject, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { canPaste, mayHoldPicture, pastedPictures, picturesIn } from '../pictures'
import { Icon, messageOf } from './bits'

/** A page or a form that takes pictures. */
interface Taker {
  /** What to say while a picture is dragged over the app. */
  text: string
  take: (files: File[]) => void
  /** A part of the form. A page has none, and waits while any sheet covers it. */
  form?: RefObject<HTMLElement | null>
}
const takers = new Set<RefObject<Taker>>()

/** The form or page that is in front. Something opened on top of it, like Touch up, keeps pictures away. */
function inFront(): Taker | undefined {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1)
  return [...takers].map((t) => t.current).findLast((t) => (t.form ? t.form.current?.closest('dialog') : undefined) === top)
}

function useTaker(taker: Taker | undefined) {
  const latest = useRef(taker!)
  latest.current = taker!
  const on = !!taker
  useEffect(() => {
    if (!on) return
    takers.add(latest)
    return () => void takers.delete(latest)
  }, [on])
}

/** Lets a page take pictures that are dropped or pasted anywhere on it. */
export const usePictures = (text: string, take: (files: File[]) => void, on = true) => useTaker(on ? { text, take } : undefined)

const inField = (target: EventTarget | null) => target instanceof Element && !!target.closest('input:not([type=file], [type=range]), textarea, [contenteditable]')

/** Listens for dropped and pasted pictures in the whole app, and shows where they go. */
export function DropArea() {
  const [over, setOver] = useState<string>()
  const [note, setNote] = useState<{ text: string; problem?: boolean }>()

  useEffect(() => {
    if (!note?.problem) return
    const timer = setTimeout(() => setNote(undefined), 12_000)
    return () => clearTimeout(timer)
  }, [note])

  useEffect(() => {
    // Pictures of the app itself can be dragged by accident, and must not be added again.
    let own = false
    let timer = 0
    const hide = () => {
      clearTimeout(timer)
      setOver(undefined)
    }
    const concerns = (e: DragEvent) => !own && !!e.dataTransfer && mayHoldPicture(e.dataTransfer.types) && (e.dataTransfer.types.includes('Files') || !inField(e.target))

    async function hand(taker: Taker, pictures: Promise<File[]>) {
      setNote({ text: 'Getting the picture…' })
      try {
        taker.take(await pictures)
        setNote(undefined)
      } catch (err) {
        setNote({ text: messageOf(err), problem: true })
      }
    }

    const on = {
      dragstart: () => void (own = true),
      dragend: () => void (own = false),
      dragover(e: DragEvent) {
        if (!concerns(e)) return
        // Without this the browser would leave the app and open the picture.
        e.preventDefault()
        const taker = inFront()
        e.dataTransfer!.dropEffect = taker ? 'copy' : 'none'
        setOver(taker?.text)
        // Not every browser tells when the drag has left the window.
        clearTimeout(timer)
        timer = window.setTimeout(hide, 1500)
      },
      dragleave: (e: DragEvent) => void (e.relatedTarget || hide()),
      drop(e: DragEvent) {
        hide()
        if (!concerns(e)) return
        e.preventDefault()
        const taker = inFront()
        if (taker) void hand(taker, picturesIn(e.dataTransfer!))
      },
      paste(e: ClipboardEvent) {
        const data = e.clipboardData
        const taker = inFront()
        if (!data || !taker) return
        // Text belongs in the field, also when an office program adds a picture of it.
        const hasFiles = [...data.files].some((f) => f.type.startsWith('image/'))
        if (inField(e.target) ? !hasFiles || data.types.includes('text/plain') : !hasFiles && !/<img\s/i.test(data.getData('text/html'))) return
        e.preventDefault()
        void hand(taker, picturesIn(data))
      },
    }
    const all = Object.entries(on) as [string, EventListener][]
    all.forEach(([name, run]) => addEventListener(name, run))
    return () => {
      clearTimeout(timer)
      all.forEach(([name, run]) => removeEventListener(name, run))
    }
  }, [])

  if (!over && !note) return null
  // An open sheet covers everything outside of it, so this goes inside.
  return createPortal(
    over ? (
      <div className="droparea"><p><Icon name="plus" />{over}</p></div>
    ) : (
      <div className="toast" role={note!.problem ? 'alert' : 'status'}>
        <span>{note!.text}</span>
        {note!.problem && <button type="button" className="icon bare" aria-label="Close message" onClick={() => setNote(undefined)}><Icon name="close" /></button>}
      </div>
    ),
    [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body,
  )
}

interface FieldProps {
  /** On the button that opens the camera or the files. */
  text: string
  /** What to say while a picture is dragged over the form. */
  dropText: string
  onPick: (file: File) => void
  /** Takes several pictures at once, if the form can hand them on. */
  onSeveral?: (files: File[]) => void
  /** On a page, where dropped pictures are for the page. */
  inPage?: boolean
}

/** Takes a photo from the camera, the files, the clipboard or a drag. */
export function PhotoField({ text, dropText, onPick, onSeveral, inPage }: FieldProps) {
  const form = useRef<HTMLDivElement>(null)
  const [problem, setProblem] = useState('')
  function take(files: File[]) {
    setProblem('')
    if (files.length > 1 && onSeveral) onSeveral(files)
    else if (files[0]) onPick(files[0])
  }
  useTaker(inPage ? undefined : { text: dropText, take, form })
  return (
    <div className="photofield" ref={form}>
      <div className={onSeveral ? 'btns tiles' : 'btns'}>
        <label className="file">
          <Icon name="camera" />
          {text}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              take(files)
            }}
          />
        </label>
        {onSeveral && (
          <label className="file">
            <Icon name="photos" />
            Add several photos at once
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const files = [...(e.target.files ?? [])]
                e.target.value = ''
                if (files.length) onSeveral(files)
              }}
            />
          </label>
        )}
        {canPaste() && <button type="button" className="quiet" onClick={() => void pastedPictures().then(take, (e) => setProblem(messageOf(e)))}><Icon name="paste" />Paste</button>}
      </div>
      {!inPage && <p className="soft small mouse">You can also drag a picture in, or press Ctrl+V.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </div>
  )
}
