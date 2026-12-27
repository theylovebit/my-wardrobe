import { useEffect, useRef, useState } from 'react'
import { backupFiles } from '../backup'
import { dayKey } from '../calendar'
import { pictureOfFit } from '../post'
import { zip } from '../zip'
import { Icon, messageOf } from './bits'
import type { WardrobeData } from './data'
import { Row } from './rows'

/** Downloads everything the person has saved as one file. */
export function Backup({ data }: { data: WardrobeData }) {
  const [step, setStep] = useState<{ done: number; all: number }>()
  const [problem, setProblem] = useState('')
  const [ready, setReady] = useState<{ url: string; name: string; missing: number; size: number }>()
  const gone = useRef(false)
  useEffect(() => {
    gone.current = false
    return () => void (gone.current = true)
  }, [])
  // The file stays in memory as long as its link does.
  useEffect(() => () => void (ready && URL.revokeObjectURL(ready.url)), [ready])

  async function start() {
    setProblem('')
    setReady(undefined)
    setStep({ done: 0, all: 0 })
    try {
      const all = data.everything()
      const { files, missing } = await backupFiles(all, data.types, {
        open: data.openPhoto,
        openCover: async () => {
          const answer = await fetch(all.profile.coverUrl!)
          if (!answer.ok) throw new Error('No cover')
          return answer.blob()
        },
        draw: async (fit) => (await pictureOfFit(fit, all.items, data.types, data.openPhoto)).picture,
        onStep: (done, count) => {
          if (gone.current) throw new Error('Closed')
          setStep({ done, all: count })
        },
      })
      const file = await zip(files)
      if (gone.current) return
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: `My wardrobe ${dayKey(new Date())}.zip` })
      link.click()
      setReady({ url: link.href, name: link.download, missing, size: file.size })
    } catch (e) {
      if (!gone.current) setProblem(`The backup could not be made. ${messageOf(e)}`)
    }
    if (!gone.current) setStep(undefined)
  }

  return (
    <div className="set-group">
      <Row
        name="Everything in one file"
        note="Your pieces, photos, fits, lists and calendar. Keep the file somewhere safe, because it also holds private things such as your measurements."
        extra={(step || ready || problem) && (
          <>
            {step && (
              <div className="set-ask" role="status">
                <p>{step.all && step.done < step.all ? `Packing picture ${step.done + 1} of ${step.all}. Keep this open.` : 'Almost done…'}</p>
              </div>
            )}
            {ready && (
              <p role="status">
                Your backup is ready ({Math.max(0.1, ready.size / 1e6).toFixed(1)} MB). If the download didn’t start, <a href={ready.url} download={ready.name}>save it here</a>.
                {ready.missing > 0 && ` ${ready.missing === 1 ? '1 picture is' : `${ready.missing} pictures are`} missing, because ${ready.missing === 1 ? 'it' : 'they'} could not be loaded. Check your connection and make a new one.`}
              </p>
            )}
            {problem && <p className="problem" role="alert">{problem}</p>}
          </>
        )}
      >
        {!step && <button type="button" className="quiet with" disabled={!data.items} onClick={() => void start()}><Icon name="download" />{ready ? 'Make a new backup' : 'Download a backup'}</button>}
      </Row>
    </div>
  )
}
