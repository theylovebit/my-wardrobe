import { type ReactNode, useEffect, useRef, useState } from 'react'
import { pictureOfList } from '../listpicture'
import type { Outfit } from '../outfit'
import { canvasOf, readImage, toBlob } from '../photo'
import { pictureOfFit } from '../post'
import type { Wanted } from '../tobuy'
import { Chip, Icon, messageOf, Sheet } from './bits'
import { backOf, tint } from './Cards'
import type { WardrobeData } from './data'

const canCopy = () => typeof ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function'

/** Makes one picture of a fit, to send to any chat. Nothing is posted in the app. */
export function ShareSheet({ fit, data, onClose }: { fit: Outfit; data: WardrobeData; onClose: () => void }) {
  async function make(frame: HTMLElement) {
    const img = await readImage((await pictureOfFit(fit, data.items!, data.types, data.openPhoto)).picture)
    // Chats show see-through pictures on black or as stickers, so the color behind the fit goes along.
    const { canvas, ctx } = canvasOf(img.naturalWidth, img.naturalHeight)
    ctx.fillStyle = getComputedStyle(frame).backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0)
    return toBlob(canvas, 'image/png')
  }
  return <SharePicture name={fit.name} make={make} frame="big tall toshare" background={fit.background ? undefined : backOf(fit, tint(fit.id))} onClose={onClose} />
}

const TILES = ['--t0', '--t1', '--t2', '--t3', '--t4', '--t5']
/** Makes one picture of the to-buy list. */
export function ShareList({ list, data, onClose }: { list: Wanted[]; data: WardrobeData; onClose: () => void }) {
  const [prices, setPrices] = useState(false)
  function make(frame: HTMLElement) {
    // The colors are written as light-dark(), so the browser works them out on something that is on the page.
    const colorOf = (name: string) => {
      frame.style.color = `var(${name})`
      const { color } = getComputedStyle(frame)
      frame.style.color = ''
      return color
    }
    return pictureOfList(list, data.types, data.openPhoto, { ground: colorOf('--bg'), tiles: TILES.map(colorOf), ink: colorOf('--ink'), soft: colorOf('--soft') }, prices ? data.settings.region : undefined)
  }
  return (
    <SharePicture key={String(prices)} name="My to-buy list" make={make} frame="big listed-picture" onClose={onClose}>
      {list.some((i) => i.to_buy.price !== undefined) && <div className="wrap"><Chip on={prices} onClick={() => setPrices(!prices)}>Show prices</Chip></div>}
    </SharePicture>
  )
}

interface Props {
  name: string
  /** Gets the box that the picture will be shown in. */
  make: (frame: HTMLElement) => Promise<Blob>
  frame: string
  background?: string
  onClose: () => void
  children?: ReactNode
}
function SharePicture({ name, make, frame: className, background, onClose, children }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [made, setMade] = useState<{ file: File; url: string }>()
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let gone = false
    let url = ''
    make(frame.current!)
      .then((picture) => {
        if (gone) return
        const file = new File([picture], `${name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'My fit'}.png`, { type: 'image/png' })
        url = URL.createObjectURL(file)
        setMade({ file, url })
      })
      .catch((e) => !gone && setProblem(`The picture could not be made. ${messageOf(e)}`))
    return () => {
      gone = true
      URL.revokeObjectURL(url)
    }
    // What is shown cannot change while this is open.
  }, [])

  async function run(job: () => Promise<void>, done: string) {
    setNote('')
    setProblem('')
    try {
      await job()
      setNote(done)
    } catch (e) {
      // Closing the list of apps is not a problem.
      if ((e as Error).name !== 'AbortError') setProblem('That didn’t work in this browser. Save the picture instead, and add it to your chat.')
    }
  }
  function save() {
    Object.assign(document.createElement('a'), { href: made!.url, download: made!.file.name }).click()
    setProblem('')
    setNote('The picture is saved with your downloads.')
  }
  const sends = !!made && !!navigator.canShare?.({ files: [made.file] })
  return (
    <Sheet title={`Share ${name}`} onClose={onClose}>
      <div ref={frame} className={className} style={{ background }} aria-busy={!made && !problem}>{made && <img src={made.url} alt={name} />}</div>
      <p className="soft small">Send this picture with WhatsApp or any other chat. It isn’t posted in the app.</p>
      {children}
      {note && <p role="status">{note}</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns">
        <button className="quiet with" disabled={!made} onClick={save}><Icon name="download" />Save picture</button>
        {canCopy() && <button className={sends ? 'quiet with' : 'main with'} disabled={!made} onClick={() => void run(() => navigator.clipboard.write([new ClipboardItem({ 'image/png': made!.file })]), 'Copied. Paste it into your chat.')}><Icon name="paste" />Copy picture</button>}
        {sends && <button className="main with" onClick={() => void run(() => navigator.share({ files: [made!.file] }), '')}><Icon name="share" />Send</button>}
      </div>
    </Sheet>
  )
}
