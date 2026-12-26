import { useEffect, useRef, useState } from 'react'
import type { NewPhoto } from '../data/store'
import { type Cut, cutOut, eraseAt, shrink, turn, WHOLE } from '../photo'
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

/** The cut out picture after one step of touching it up. */
interface Step extends Cut {
  /** The whole photo it lies in, turned the same way. */
  base: Blob
  /** Where that photo is stored already, if it is. */
  path?: string
  /** Set if this step turned the picture, together with the step that it started from. */
  turned?: { degrees: number; from: Step }
}
export interface PhotoState {
  /** The photo as taken. */
  original?: Blob
  /** Every step can be undone. */
  steps: Step[]
  useCut: boolean
  /** How far the picture should be turned. Following it takes a moment. */
  degrees: number
  status: string
  problem: string
}
export const NO_PHOTO: PhotoState = { steps: [], useCut: true, degrees: 0, status: '', problem: '' }

/** What the form shows of a photo. */
export function shownPhoto({ original, steps, useCut }: PhotoState): Blob | undefined {
  const step = steps.at(-1)
  // Without the original, a saved picture is all there is.
  return useCut && step ? step.picture : original ? (step?.base ?? original) : undefined
}

/** What to save, or undefined if there is no new picture. */
export function photoToSave(s: PhotoState): NewPhoto | undefined {
  const last = s.useCut ? s.steps.at(-1) : undefined
  if (!last) return s.original && { picture: s.steps.at(-1)?.base ?? s.original }
  return { picture: last.picture, source: s.original ? { photo: last.path ?? last.base, box: last.box } : undefined }
}

/** A photo that is kept outside of the form, so that it outlives it. */
export interface HeldPhoto {
  state: PhotoState
  change: (part: Partial<PhotoState>) => void
  pick: (file: File) => void
}

/** The photo in the form: picking one, cutting it out, and touching it up. All of it runs beside the form, which stays usable. */
export function usePhoto(saved: Item, open: (path: string) => Promise<Blob>, held?: HeldPhoto) {
  const [own, setOwn] = useState(NO_PHOTO)
  const state = held?.state ?? own
  // Saving can start before the last change is drawn, so the newest state is also kept here.
  const now = useRef(state)
  if (held) now.current = held.state
  const change = (part: Partial<PhotoState>) => {
    now.current = { ...now.current, ...part }
    if (held) held.change(part)
    else setOwn(now.current)
  }
  const latest = useRef(0)
  const work = useRef<Promise<unknown>>(Promise.resolve())
  /** Whether the first step is the saved picture itself. */
  const fromSaved = useRef(false)
  const turning = useRef(false)
  /** How everything was before touching up, and the picture that started with. */
  const before = useRef<{ state: PhotoState; first?: Step }>(undefined)

  const { original, steps, useCut, status, problem } = state
  const step = steps.at(-1)
  const hasOriginal = !!original
  const url = useBlobUrl(shownPhoto(state))
  const isSaved = !original && !step && !!saved.photoUrl
  const add = (next: Step) => change({ problem: '', steps: [...now.current.steps, next], degrees: next.turned?.degrees ?? 0 })

  async function prepare(file: File) {
    const turn = ++latest.current
    const mine = (part: Partial<PhotoState>) => turn === latest.current && change(part)
    fromSaved.current = false
    change({ ...NO_PHOTO, original: undefined, status: 'Getting the photo ready…' })
    try {
      const small = await shrink(file)
      mine({ original: small, status: 'Cutting out the background. You can fill in the rest meanwhile.' })
      try {
        const first = await cutOut(file, small, (share) =>
          mine({ status: share < 1 ? `Getting the background remover, first time only: ${Math.round(share * 100)}%. You can fill in the rest meanwhile.` : 'Cutting out the background…' }),
        )
        mine({ steps: [{ ...first, base: small }] })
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
    const first = { picture, box, base: whole ?? picture, path }
    before.current = { state: before.current!.state, first }
    change({ original: whole, steps: [first] })
  }

  /** Runs one job after the other. */
  function queue(name: string, failed: string, job: () => Promise<void>) {
    change({ problem: '', status: name })
    work.current = work.current
      .then(job)
      .catch((e) => {
        console.error(e)
        change({ problem: failed })
      })
      .then(() => change({ status: '' }))
  }

  return {
    url: url ?? saved.photoUrl,
    step,
    status,
    problem,
    hasBoth: !!(original && step),
    useCut,
    setUseCut: (on: boolean) => change({ useCut: on }),
    canTouchUp: !status.startsWith('Cutting') && !status.startsWith('Getting') && (isSaved || !!(original || step)),
    /** Whether lost parts can come back from the photo as it was taken. */
    keptOriginal: isSaved ? !!saved.source : hasOriginal,
    canUndo: steps.length > 1,
    /** Whether there is a new or changed picture that is not saved. */
    changed: (!!original && !fromSaved.current) || steps.length > 1,
    pick: (file: File) => void (held ? held.pick(file) : (work.current = prepare(file))),
    undo() {
      const rest = now.current.steps.slice(0, -1)
      change({ steps: rest, degrees: rest.at(-1)?.turned?.degrees ?? 0 })
    },
    /** Gets everything that touching up needs. */
    startTouchUp() {
      before.current = { state: now.current, first: step }
      change({ useCut: true })
      if (isSaved) queue('Getting the photo…', 'The photo could not be opened. Try again.', openSaved)
      // The background could not be removed, so it is there to be rubbed out.
      else if (!step && original) {
        const first = { picture: original, box: WHOLE, base: original }
        before.current.first = first
        change({ steps: [first] })
      }
    },
    /** Whether there is something to lose by going back. */
    touched: !!before.current?.first && (step !== before.current.first || state.degrees !== (step.turned?.degrees ?? 0)),
    /** Puts everything back to how it was before touching up. */
    cancelTouchUp() {
      const { state: was } = before.current!
      // Work that is still going on would add its result afterwards.
      work.current = work.current.then(() => change(was))
    },
    /** Adds what the brush made. */
    brushed(made: Promise<Cut>) {
      work.current = Promise.all([made, work.current]).then(
        ([next]) => {
          const { base, path } = now.current.steps.at(-1)!
          add({ ...next, base, path })
        },
        // A new copy of the last step makes the picture draw itself again.
        () => change({ problem: 'Nothing would be left of the picture.', steps: [...now.current.steps.slice(0, -1), { ...now.current.steps.at(-1)! }] }),
      )
    },
    /** x and y run from 0 to 1 across the picture. */
    erase(x: number, y: number) {
      queue('Erasing…', 'That could not be erased. Try again.', async () => {
        const { base, path, ...cut } = now.current.steps.at(-1)!
        const next = await eraseAt(cut, x, y)
        if (next) add({ ...next, base, path })
      })
    },
    degrees: state.degrees,
    turnTo(degrees: number) {
      change({ degrees })
      // While it is still turning, only the newest angle counts.
      if (turning.current) return
      turning.current = true
      queue('Turning…', 'That could not be turned. Try again.', async () => {
        try {
          for (;;) {
            const wanted = now.current.degrees
            const all = now.current.steps
            const last = all.at(-1)!
            // Turning on always starts from the picture before, so that it stays sharp and one undo takes it all back.
            const from = last.turned?.from ?? last
            const before = last.turned ? all.slice(0, -1) : all
            if (wanted === (last.turned?.degrees ?? 0)) return
            if (wanted % 360 === 0) change({ steps: before, degrees: 0 })
            else {
              const { base, cut } = await turn(from.base, from, wanted)
              change({ steps: [...before, { ...cut, base, turned: { degrees: wanted, from } }] })
            }
          }
        } finally {
          turning.current = false
        }
      })
    },
    /** What to save, or undefined if the picture stays as it is. Waits for work that is still going on. */
    async ready(): Promise<NewPhoto | undefined> {
      await work.current
      const s = now.current
      return fromSaved.current && s.useCut && s.steps.length === 1 ? undefined : photoToSave(s)
    },
  }
}
