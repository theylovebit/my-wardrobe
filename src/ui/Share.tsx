import { useEffect, useRef, useState } from 'react'
import type { Outfit } from '../outfit'
import { canvasOf, readImage, toBlob } from '../photo'
import { pictureOfFit } from '../post'
import { Icon, messageOf, Sheet } from './bits'
import { backOf, tint } from './Cards'
import type { WardrobeData } from './data'

const canCopy = () => typeof ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function'

/** Makes one picture of a fit, to send to any chat. Nothing is posted in the app. */
export function ShareSheet({ fit, data, onClose }: { fit: Outfit; data: WardrobeData; onClose: () => void }) {
  const frame = useRef<HTMLDivElement>(null)
  const [made, setMade] = useState<{ file: File; url: string }>()
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState('')
  const { openPhoto, items, types } = data

  useEffect(() => {
    let gone = false
    let url = ''
    async function make() {
      const img = await readImage((await pictureOfFit(fit, items!, types, openPhoto)).picture)
      if (gone) return
      // Chats show see-through pictures on black or as stickers, so the color behind the fit goes along.
      const { canvas, ctx } = canvasOf(img.naturalWidth, img.naturalHeight)
      ctx.fillStyle = getComputedStyle(frame.current!).backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0)
      const file = new File([await toBlob(canvas, 'image/png')], `${fit.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'My fit'}.png`, { type: 'image/png' })
      if (gone) return
      url = URL.createObjectURL(file)
      setMade({ file, url })
    }
    make().catch((e) => !gone && setProblem(`The picture could not be made. ${messageOf(e)}`))
    return () => {
      gone = true
      URL.revokeObjectURL(url)
    }
    // The fit cannot change while this is open.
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
    <Sheet title={`Share ${fit.name}`} onClose={onClose}>
      <div ref={frame} className="big tall toshare" style={{ background: fit.background ? undefined : backOf(fit, tint(fit.id)) }} aria-busy={!made && !problem}>{made && <img src={made.url} alt={fit.name} />}</div>
      <p className="soft small">Send this picture with WhatsApp or any other chat. It isn’t posted in the app.</p>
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
