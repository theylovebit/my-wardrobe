import { useEffect, useState } from 'react'
import type { Store } from '../data/store'
import type { Outfit } from '../outfit'
import type { Item } from '../wardrobe'
import { Icon } from './bits'
import { Builder } from './Builder'
import { useWardrobe } from './data'
import { Future } from './Future'
import { Outfits } from './Outfits'
import { ToBuy } from './ToBuy'
import { Wardrobe } from './Wardrobe'

type View = 'wardrobe' | 'outfits' | 'future' | 'buy' | 'fit' | 'future-fit'
const viewNow = (): View => (['outfits', 'future', 'buy', 'fit', 'future-fit'].find((v) => location.hash === `#${v}`) as View | undefined) ?? 'wardrobe'
const go = (v: View) => {
  location.hash = v
}

function useLook() {
  const [look, setLook] = useState(() => localStorage.getItem('look') ?? 'dark')
  useEffect(() => {
    document.documentElement.dataset.look = look
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', look === 'dark' ? '#181417' : '#fffafa')
    localStorage.setItem('look', look)
  }, [look])
  return [look, () => setLook(look === 'dark' ? 'light' : 'dark')] as const
}

const blank = (future: boolean, pieces: string[] = []): Outfit => ({ id: crypto.randomUUID(), name: '', future, pieces })

export function Home({ store, account }: { store: Store; account?: { email?: string; signOut: () => void } }) {
  const data = useWardrobe(store)
  const [view, setView] = useState(viewNow)
  const [look, switchLook] = useLook()
  // Kept here so that the phone's back button does not lose an unfinished outfit.
  const [draft, setDraft] = useState(() => blank(false))
  const [futureDraft, setFutureDraft] = useState(() => blank(true))

  useEffect(() => {
    const follow = () => {
      setView(viewNow())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [])

  const build = (outfit: Outfit) => {
    if (outfit.future) setFutureDraft(outfit)
    else setDraft(outfit)
    go(outfit.future ? 'future-fit' : 'fit')
  }

  if ((view === 'fit' || view === 'future-fit') && data.items) {
    const future = view === 'future-fit'
    const change = future ? setFutureDraft : setDraft
    return (
      <Builder
        key={view}
        data={data}
        draft={future ? futureDraft : draft}
        onChange={change}
        onDone={() => {
          change(blank(future))
          go(future ? 'future' : 'outfits')
        }}
      />
    )
  }

  const tab = (v: View, icon: 'hanger' | 'shirt' | 'star' | 'bag', name: string) => (
    <button aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
      <Icon name={icon} />
      {name}
    </button>
  )
  return (
    <div className="shell">
      <nav aria-label="Main">
        <b>My Wardrobe</b>
        {tab('wardrobe', 'hanger', 'Wardrobe')}
        {tab('outfits', 'shirt', 'Outfits')}
        <button className="plus" onClick={() => go(view === 'future' ? 'future-fit' : 'fit')}>
          <i><Icon name="plus" /></i>
          {view === 'future' ? 'Future fit' : 'New fit'}
        </button>
        {tab('future', 'star', 'Future fits')}
        {tab('buy', 'bag', 'To buy')}
      </nav>
      <main>
        {data.problem && (
          <p className="problem" role="alert">
            Your wardrobe could not be loaded. {data.problem} <button className="quiet" onClick={() => void data.reload()}>Try again</button>
          </p>
        )}
        {view === 'outfits' ? (
          <Outfits data={data} onNew={() => go('fit')} onEdit={build} />
        ) : view === 'future' ? (
          <Future data={data} onNew={(pieces) => (pieces ? build(blank(true, pieces)) : go('future-fit'))} onEdit={build} />
        ) : view === 'buy' ? (
          <ToBuy data={data} />
        ) : (
          <Wardrobe data={data} look={look} onSwitchLook={switchLook} account={account} onBuild={(item: Item) => build(blank(false, [item.id]))} />
        )}
      </main>
    </div>
  )
}
