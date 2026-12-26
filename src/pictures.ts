/** Finds pictures in what was dropped, copied or dragged over from another website. */

export const NO_PICTURE = 'There is no picture in that. Copy or drag a picture instead.'
export const LOCKED = 'That website doesn’t let the app read its picture. Right-click the picture, choose “Copy image” and paste it here, or save it and drag the file in.'

const isPicture = (f: Blob) => f.type.startsWith('image/')

/** Whether something being dragged can be a picture. What it really is stays hidden until it is dropped. */
export const mayHoldPicture = (types: readonly string[]) => types.includes('Files') || types.includes('text/uri-list')

/** Where the picture lies online: the picture in a copied piece of a page first, then a link. */
export function addressIn(html: string, links: string): string | undefined {
  const source = html && new DOMParser().parseFromString(html, 'text/html').querySelector('img')?.getAttribute('src')
  const all = [source, ...links.split(/\r?\n/).filter((l) => !l.startsWith('#'))]
  return all.find((a) => a && /^(https?:|data:image\/)/i.test(a)) || undefined
}

async function load(address: string): Promise<File> {
  // The website learns nothing about the person: no cookies, and not where the request comes from.
  const answer = await fetch(address, { credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => null)
  if (!answer?.ok) throw new Error(LOCKED)
  const blob = await answer.blob()
  if (!isPicture(blob)) throw new Error(NO_PICTURE)
  return new File([blob], 'picture', { type: blob.type })
}

/** Must be called while the event is going on, because its data is gone afterwards. */
export function picturesIn(data: DataTransfer): Promise<File[]> {
  const files = [...data.files]
  const pictures = files.filter(isPicture)
  if (pictures.length) return Promise.resolve(pictures)
  const address = files.length ? undefined : addressIn(data.getData('text/html'), data.getData('text/uri-list'))
  return address ? load(address).then((f) => [f]) : Promise.reject(new Error(NO_PICTURE))
}

export const canPaste = () => typeof navigator.clipboard?.read === 'function'

/** Reads the clipboard after a press on a button. The browser may ask the person first. */
export async function pastedPictures(): Promise<File[]> {
  const items = await navigator.clipboard.read().catch((e: Error) => {
    throw new Error(e.name === 'NotAllowedError' ? 'The browser didn’t let the app paste. Try again and allow it.' : NO_PICTURE)
  })
  for (const item of items) {
    const type = item.types.find((t) => t.startsWith('image/'))
    if (type) return [new File([await item.getType(type)], 'picture', { type })]
  }
  for (const item of items) {
    if (!item.types.includes('text/html')) continue
    const address = addressIn(await (await item.getType('text/html')).text(), '')
    if (address) return [await load(address)]
  }
  throw new Error(NO_PICTURE)
}
