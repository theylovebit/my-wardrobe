import { useEffect, useRef, useState } from 'react'
import type { PhotoChange } from '../data/store'
import { cutOut, eraseAt, shrink } from '../photo'

function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

/** The photo in the form: picking one, cutting it out, and erasing leftovers. All of it runs beside the form, which stays usable. */
export function usePhoto(savedUrl?: string) {
  const [original, setOriginal] = useState<Blob>()
  /** The cut out photo after each step, so that every step can be undone. */
  const [cuts, setCuts] = useState<Blob[]>([])
  const [useCut, setUseCut] = useState(true)
  const [status, setStatus] = useState('')
  const [problem, setProblem] = useState('')
  const latest = useRef(0)
  const work = useRef<Promise<Blob | undefined>>(Promise.resolve(undefined))

  const cut = cuts.at(-1)
  const chosen = useCut && cut ? cut : original
  const url = useBlobUrl(chosen)

  async function prepare(file: File): Promise<Blob | undefined> {
    const turn = ++latest.current
    const now = (job: () => void) => turn === latest.current && job()
    setProblem('')
    setOriginal(undefined)
    setCuts([])
    setUseCut(true)
    setStatus('Getting the photo ready…')
    let result: Blob | undefined
    try {
      const small = (result = await shrink(file))
      now(() => setOriginal(small))
      now(() => setStatus('Cutting out the background. You can fill in the rest meanwhile.'))
      try {
        const first = (result = await cutOut(file, small, (share) =>
          now(() => setStatus(share < 1 ? `Getting the background remover, first time only: ${Math.round(share * 100)}%. You can fill in the rest meanwhile.` : 'Cutting out the background…')),
        ))
        now(() => setCuts([first]))
      } catch (err) {
        console.error(err)
        now(() => setProblem('The background could not be removed, so the photo stays as it is. You can still save it.'))
      }
    } catch {
      now(() => setProblem('That picture could not be opened. Try a JPG or PNG.'))
    }
    now(() => setStatus(''))
    return result
  }

  return {
    url: url ?? savedUrl,
    status,
    problem,
    hasBoth: !!(original && cut),
    useCut,
    setUseCut,
    /** Leftovers can be erased from a cut out photo, also from one that was saved before. */
    canErase: !status && (original ? !!cut && useCut : !!savedUrl),
    canUndo: original ? cuts.length > 1 : cuts.length > 0,
    pick: (file: File) => void (work.current = prepare(file)),
    undo: () => setCuts((all) => all.slice(0, -1)),
    /** x and y run from 0 to 1 across the picture. */
    async erase(x: number, y: number) {
      setProblem('')
      setStatus('Erasing…')
      try {
        const from = cut ?? (await (await fetch(savedUrl!)).blob())
        const next = await eraseAt(from, x, y)
        if (next) setCuts((all) => [...all, next])
      } catch {
        setProblem('That could not be erased. Try again.')
      }
      setStatus('')
    },
    /** What to save. Waits for a cutout that is still being made. */
    ready: (): Promise<PhotoChange> => (status ? work.current.then((made) => made ?? chosen) : Promise.resolve(chosen)),
  }
}
