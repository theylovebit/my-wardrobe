import { useEffect, useRef, useState } from 'react'
import type { NewPhoto } from '../data/store'
import { type Cut, cutOut, eraseAt, shrink, WHOLE } from '../photo'
import type { Item } from '../wardrobe'

export function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

interface State {
  /** The photo as taken. */
  original?: Blob
  /** Where the original is stored already, if it is. */
  path?: string
  /** The cut out picture after each step, so that every step can be undone. */
  cuts: Cut[]
  useCut: boolean
  status: string
  problem: string
}
const EMPTY: State = { cuts: [], useCut: true, status: '', problem: '' }

/** The photo in the form: picking one, cutting it out, and touching it up. All of it runs beside the form, which stays usable. */
export function usePhoto(saved: Item, open: (path: string) => Promise<Blob>) {
  const [state, setState] = useState(EMPTY)
  // Saving can start before the last change is drawn, so the newest state is also kept here.
  const now = useRef(state)
  const change = (part: Partial<State>) => setState((now.current = { ...now.current, ...part }))
  const latest = useRef(0)
  const work = useRef<Promise<unknown>>(Promise.resolve())
  /** Whether the first cut is the saved picture itself. */
  const fromSaved = useRef(false)

  const { original, cuts, useCut, status, problem } = state
  const cut = cuts.at(-1)
  const url = useBlobUrl(useCut && cut ? cut.picture : original)
  const isSaved = !original && !cut && !!saved.photoUrl

  async function prepare(file: File) {
    const turn = ++latest.current
    const mine = (part: Partial<State>) => turn === latest.current && change(part)
    fromSaved.current = false
    change({ ...EMPTY, original: undefined, path: undefined, status: 'Getting the photo ready…' })
    try {
      const small = await shrink(file)
      mine({ original: small, status: 'Cutting out the background. You can fill in the rest meanwhile.' })
      try {
        const first = await cutOut(file, small, (share) =>
          mine({ status: share < 1 ? `Getting the background remover, first time only: ${Math.round(share * 100)}%. You can fill in the rest meanwhile.` : 'Cutting out the background…' }),
        )
        mine({ cuts: [first] })
      } catch (err) {
        console.error(err)
        mine({ problem: 'The background could not be removed, so the photo stays as it is. You can still save it.' })
      }
    } catch {
      mine({ problem: 'That picture could not be opened. Try a JPG or PNG.' })
    }
    mine({ status: '' })
  }

  /** Opens the saved picture for changes, with the photo it was made from if that was kept. */
  async function openSaved() {
    const { photo: path, ...box } = saved.source ?? { photo: undefined, ...WHOLE }
    const [picture, whole] = await Promise.all([fetch(saved.photoUrl!).then((r) => r.blob()), path ? open(path) : undefined])
    fromSaved.current = true
    change({ original: whole, path, cuts: [{ picture, box }] })
  }

  async function touchUp(name: string, failed: string, job: () => Promise<void>) {
    change({ problem: '', status: name })
    try {
      if (isSaved) await openSaved()
      await job()
    } catch {
      change({ problem: failed })
    }
    change({ status: '' })
  }

  return {
    url: url ?? saved.photoUrl,
    original,
    cut,
    status,
    problem,
    hasBoth: !!(original && cut),
    useCut,
    setUseCut: (on: boolean) => change({ useCut: on }),
    /** Leftovers can be erased from a cut out photo, also from one that was saved before. */
    canErase: !status && (isSaved || (!!cut && useCut)),
    /** The brush needs the photo as it was taken. */
    canBrush: !status && (isSaved ? !!saved.source : !!(original && cut && useCut)),
    canUndo: cuts.length > 1,
    pick: (file: File) => void (work.current = prepare(file)),
    undo: () => change({ cuts: cuts.slice(0, -1) }),
    /** Gets everything the brush needs. */
    startBrush: () => isSaved && (work.current = touchUp('Getting the original photo…', 'The original photo could not be opened. Try again.', async () => {})),
    /** Adds what the brush made. */
    brushed(made: Promise<Cut>) {
      work.current = Promise.all([made, work.current]).then(
        ([next]) => change({ problem: '', cuts: [...now.current.cuts, next] }),
        () => change({ problem: 'Nothing would be left of the picture.', cuts: [...now.current.cuts.slice(0, -1), { ...now.current.cuts.at(-1)! }] }),
      )
    },
    /** x and y run from 0 to 1 across the picture. */
    erase(x: number, y: number) {
      work.current = touchUp('Erasing…', 'That could not be erased. Try again.', async () => {
        const next = await eraseAt(now.current.cuts.at(-1)!, x, y)
        if (next) change({ cuts: [...now.current.cuts, next] })
      })
    },
    /** What to save, or undefined if the picture stays as it is. Waits for work that is still going on. */
    async ready(): Promise<NewPhoto | undefined> {
      await work.current
      const s = now.current
      const last = s.useCut ? s.cuts.at(-1) : undefined
      if (!last) return s.original && { picture: s.original }
      if (fromSaved.current && s.cuts.length === 1) return undefined
      const from = s.path ?? s.original
      return { picture: last.picture, source: from ? { photo: from, box: last.box } : undefined }
    },
  }
}
