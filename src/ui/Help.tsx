import { type ReactNode, useEffect, useRef, useState } from 'react'
import { searchHelp } from '../help'
import { Icon, type IconName } from './bits'
import { useGuides } from './Guide'

/** With this few results, a search shows their answers right away. */
const FEW = 3

function Fold({ icon, title, line, open, children }: { icon?: IconName; title: string; line?: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open}>
      <summary>
        {icon && <i className="sign"><Icon name={icon} /></i>}
        <span>{title}{line && <span className="soft small">{line}</span>}</span>
      </summary>
      <div className="told">{children}</div>
    </details>
  )
}

/** What every area is for, what the signs mean, and answers to common questions. */
export function Help({ area }: { /** The area to open right away. */ area?: string }) {
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  const { again } = useGuides()
  const page = useRef<HTMLDivElement>(null)
  const { areas, signs, groups } = searchHelp(text)
  const searching = !!text.trim()
  const found = areas.length + signs.length + groups.reduce((n, g) => n + g.questions.length, 0)
  const open = searching && found <= FEW
  useEffect(() => {
    if (area) page.current!.querySelector(`#about-${CSS.escape(area)}`)?.scrollIntoView({ block: 'center' })
  }, [area])

  return (
    <div className="page help" ref={page}>
      <header className="top"><h1>Help</h1></header>
      <div className="find"><input type="search" placeholder="Search, such as background or budget" aria-label="Search the help" value={text} onChange={(e) => setText(e.target.value)} /></div>
      {!found && <p className="center soft">Nothing about “{text.trim()}” yet. Try another word, or ask the person who invited you.</p>}
      <div className="halves">
        {areas.length + signs.length > 0 && (
          <div>
            {areas.length > 0 && (
              <section>
                <h2>What each area does</h2>
                {areas.map((a) => (
                  <div key={a.id} id={`about-${a.id}`}>
                    <Fold key={String(open)} icon={a.icon} title={a.name} line={a.about} open={open || (!searching && a.id === area)}>
                      <ul>{[...a.points.map((p) => p[1]), ...a.more].map((t) => <li key={t}>{t}</li>)}</ul>
                      {a.page && <a className="quiet" href={`#${a.id}`}>Open {a.name}</a>}
                    </Fold>
                  </div>
                ))}
              </section>
            )}
            {signs.length > 0 && (
              <section>
                <h2>What the signs mean</h2>
                <ul className="signs">{signs.map((s) => <li key={s.name}><i className="sign"><Icon name={s.icon} /></i><span><strong>{s.name}</strong><span className="soft small">{s.text}</span></span></li>)}</ul>
              </section>
            )}
          </div>
        )}
        {groups.length > 0 && (
          <div>
            <section>
              <h2>Questions and answers</h2>
              {groups.map((g) => (
                <div key={g.name} className="asked">
                  <h3>{g.name}</h3>
                  {g.questions.map((q) => <Fold key={q.ask + open} title={q.ask} open={open}>{q.answer.map((t) => <p key={t}>{t}</p>)}</Fold>)}
                </div>
              ))}
            </section>
          </div>
        )}
      </div>
      {!searching && (
        <section className="again">
          <p>{shown ? 'Done. Each page shows its guide again.' : 'Every page has a short guide. The question mark beside its name opens it.'}</p>
          <button className="quiet" disabled={shown} onClick={() => { again(); setShown(true) }}>Show all guides again</button>
        </section>
      )}
    </div>
  )
}
