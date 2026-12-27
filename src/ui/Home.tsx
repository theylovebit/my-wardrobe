import { useEffect, useState } from 'react'
import type { Social } from '../data/social'
import type { Store } from '../data/store'
import type { Outfit } from '../outfit'
import { applyColors } from '../theme'
import type { Item } from '../wardrobe'
import { AskSheet } from './Ask'
import { Icon } from './bits'
import { BatchPage, useBatch } from './Batch'
import { Builder } from './Builder'
import { useWardrobe } from './data'
import { Friends, useCircle } from './Friends'
import { Future, type FutureTab } from './Future'
import { GuideProvider } from './Guide'
import { Help } from './Help'
import { Ideas } from './Ideas'
import { NewsPage, NewsPanel } from './NewsPage'
import { Outfits, type OutfitsTab } from './Outfits'
import { PersonPage } from './Person'
import { Avatar, FirstProfile, Profile } from './Profile'
import { PostPage } from './Posts'
import { type Update, UpdateNotice, Version } from './useUpdate'
import { SECTIONS, type Section, SettingsPage } from './SettingsPage'
import { ShareSheet } from './Share'
import { ToBuy } from './ToBuy'
import { Today } from './Today'
import { Wardrobe } from './Wardrobe'

type View = 'today' | 'wardrobe' | 'outfits' | 'ideas' | 'friends' | 'person' | 'news' | 'future' | 'buy' | 'profile' | 'photos' | 'fit' | 'future-fit' | 'post' | 'settings' | 'help'
/** Whose profile the address asks for. */
const personNow = () => location.hash.match(/^#person=(.+)$/)?.[1]
/** The area that the address asks help about. */
const helpNow = () => location.hash.match(/^#help=(.+)$/)?.[1]
/** The section of the settings that the address asks for. */
const sectionNow = () => SECTIONS.find((s) => location.hash === `#settings=${s}`)
const openPerson = (id: string) => {
  location.hash = `person=${id}`
}
const openSection = (section?: Section) => {
  location.hash = section ? `settings=${section}` : 'settings'
}
const viewNow = (): View => personNow() ? 'person' : /^#settings(=|$)/.test(location.hash) ? 'settings' : /^#help(=|$)/.test(location.hash) ? 'help' : (['wardrobe', 'outfits', 'ideas', 'friends', 'news', 'future', 'buy', 'profile', 'photos', 'fit', 'future-fit', 'post'].find((v) => location.hash === `#${v}`) as View | undefined) ?? 'today'
const go = (v: View) => {
  location.hash = v
}

const TITLES: Record<View, string> = { today: 'Today', wardrobe: 'Wardrobe', outfits: 'Outfits', ideas: 'Ideas', friends: 'Friends', person: 'Friends', news: 'Notifications', future: 'Future pieces', buy: 'To buy', profile: 'Profile', photos: 'New photos', fit: 'New fit', 'future-fit': 'New future fit', post: 'Post a fit', settings: 'Settings', help: 'Help' }

function useLook() {
  const [look, setLook] = useState(() => localStorage.getItem('look') ?? 'dark')
  useEffect(() => applyColors({ look }), [look])
  return [look, () => setLook(look === 'dark' ? 'light' : 'dark')] as const
}

/** An unfinished fit without the pieces that were deleted since. */
const withoutGone = (o: Outfit, items: Item[]): Outfit => (o.pieces.every((id) => items.some((i) => i.id === id)) ? o : { ...o, pieces: o.pieces.filter((id) => items.some((i) => i.id === id)) })

const blank = (future: boolean, pieces: string[] = []): Outfit => ({ id: crypto.randomUUID(), name: '', future, pieces })

function useDraft(key: string, future = false) {
  const [draft, setDraft] = useState<Outfit>(() => JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? blank(future))
  useEffect(() => sessionStorage.setItem(key, JSON.stringify(draft)), [key, draft])
  return [draft, setDraft] as const
}

/** Whether there is a connection. Calls `back` once it returns. */
function useOnline(back: () => Promise<unknown>) {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const change = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) void back()
    }
    addEventListener('online', change)
    addEventListener('offline', change)
    return () => {
      removeEventListener('online', change)
      removeEventListener('offline', change)
    }
  }, [back])
  return online
}

export function Home({ store, social, update, account, isNew = !!account }: { store: Store; social: Social; update: Update; account?: { email?: string; signOut: () => void }; /** Whether someone without a username may be asked for one. */ isNew?: boolean }) {
  const data = useWardrobe(store)
  const [view, setView] = useState(viewNow)
  const [personId, setPersonId] = useState(personNow)
  const [section, setSection] = useState(sectionNow)
  const [helpWith, setHelpWith] = useState(helpNow)
  const [look, switchLook] = useLook()
  const [outfitsTab, setOutfitsTab] = useState<OutfitsTab>('fits')
  /** A piece that was tapped on the first page, to be opened in the wardrobe. */
  const [piece, setPiece] = useState<string>()
  /** The day that the calendar opens with. */
  const [day, setDay] = useState<string>()
  const [later, setLater] = useState(false)
  const [futureTab, setFutureTab] = useState<FutureTab>('pieces')
  // Kept here so that the phone's back button or a refresh does not lose an unfinished outfit.
  const [draft, setDraft] = useDraft('draft')
  const [futureDraft, setFutureDraft] = useDraft('future-draft', true)
  const [posting, setPosting] = useDraft('post-draft')
  /** The fit whose picture goes to a chat. */
  const [sharing, setSharing] = useState<Outfit>()
  /** The fits to ask friends about, by their ids. */
  const [asking, setAsking] = useState<string[]>()
  /** On a wide page, notifications lie over whatever is open. A phone has a page for them. */
  const [newsOpen, setNewsOpen] = useState(false)
  const online = useOnline(data.reload)
  // The theme belongs to the person, so it is the same on the phone and the computer.
  const theme = data.items && (data.settings.theme ?? 'berry')
  useEffect(() => applyColors({ theme }), [theme])
  const batch = useBatch()
  const friends = useCircle(social, !!data.profile.username)
  useEffect(() => {
    document.title = `${TITLES[view]} · My Wardrobe`
  }, [view])

  useEffect(() => {
    const follow = () => {
      const next = viewNow()
      setView(next)
      setPersonId(personNow())
      setSection(sectionNow())
      setHelpWith(helpNow())
      setNewsOpen(false)
      if (next !== 'wardrobe') setPiece(undefined)
      scrollTo(0, 0)
    }
    addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [])

  const build = (outfit: Outfit) => {
    if (outfit.then === 'share') return setSharing(outfit)
    if (outfit.then === 'ask') return setAsking([outfit.id])
    if (outfit.posting) {
      setPosting(outfit)
      return go('post')
    }
    if (outfit.future) setFutureDraft(outfit)
    else setDraft(outfit)
    go(outfit.future ? 'future-fit' : 'fit')
  }

  /** Goes on with an unfinished new fit. Changes to a saved one stay with that one, so this never opens it. */
  function newFit() {
    const future = view === 'future'
    const now = future ? futureDraft : draft
    if (data.outfits.some((o) => o.id === now.id)) build(blank(future))
    else go(future ? 'future-fit' : 'fit')
  }

  if (isNew && data.items && !data.profile.username && !data.settings.asked && !later)
    return (
      <FirstProfile
        data={data}
        onLater={() => {
          setLater(true)
          // Without a connection, the question simply comes back another time.
          data.saveSettings({ ...data.settings, asked: true }).catch(() => {})
        }}
      />
    )

  if ((view === 'fit' || view === 'future-fit') && data.items) {
    const future = view === 'future-fit'
    const change = future ? setFutureDraft : setDraft
    return (
      <Builder
        key={view}
        data={data}
        draft={withoutGone(future ? futureDraft : draft, data.items)}
        onChange={change}
        onDone={(saved) => {
          const { idea } = future ? futureDraft : draft
          change(blank(future))
          if (future) setFutureTab('fits')
          else setOutfitsTab('fits')
          go(idea && !saved ? 'ideas' : future ? 'future' : 'outfits')
        }}
      />
    )
  }

  if (view === 'post' && data.items && posting.pieces.length)
    return (
      <PostPage
        data={data}
        fit={posting}
        onChange={setPosting}
        onDone={(posted) => {
          const { future } = posting
          if (future) setFutureTab('fits')
          setPosting(blank(false))
          go(posted ? 'profile' : future ? 'future' : 'outfits')
        }}
      />
    )

  /** Also closes the notifications when their page is open below them already. */
  const leave = (v: View) => {
    setNewsOpen(false)
    go(v)
  }
  const current = (v: View) => (view === v && !newsOpen ? 'page' : undefined)
  const tab = (v: View, icon: 'hanger' | 'shirt' | 'star' | 'bag', name: string, short = name) => (
    <button aria-label={name} aria-current={current(v)} onClick={() => leave(v)}>
      <Icon name={icon} />
      <span className="short">{short}</span>
      <span className="full">{name}</span>
    </button>
  )
  // The bar at the bottom of a phone is full, so there these are at the top of every page.
  const todayButton = (
    <button className="home" aria-current={current('today')} onClick={() => leave('today')}>
      <Icon name="sun" />
      Today
    </button>
  )
  const ideasButton = (
    <button className="ideas" aria-current={current('ideas')} onClick={() => leave('ideas')}>
      <Icon name="bulb" />
      Ideas
    </button>
  )
  const friendsButton = (
    <button className="friends" aria-current={current('friends') ?? current('person')} onClick={() => leave('friends')}>
      <Icon name="people" />
      Friends
    </button>
  )
  const newsButton = (
    <button className="tonews" aria-label={friends.unread ? 'Notifications, something new' : 'Notifications'} aria-current={view === 'news' || newsOpen ? 'page' : undefined} onClick={() => (view !== 'news' && matchMedia('(min-width: 820px)').matches ? setNewsOpen(!newsOpen) : go('news'))}>
      <span className="bell"><Icon name="bell" />{friends.unread && <i />}</span>
      <span className="full">Notifications</span>
    </button>
  )
  const accountButton = (
    <button className="account" aria-current={current('profile') ?? current('settings')} onClick={() => leave('profile')}>
      <Avatar url={data.profile.photoUrl} />
      Profile
    </button>
  )
  return (
    <GuideProvider data={data}>
    <div className="shell">
      <nav aria-label="Main">
        <b>My Wardrobe</b>
        {todayButton}
        {tab('wardrobe', 'hanger', 'Wardrobe')}
        {tab('outfits', 'shirt', 'Outfits')}
        {ideasButton}
        <button className="plus" onClick={newFit}>
          <i><Icon name="plus" /></i>
          {view === 'future' ? 'Future fit' : 'New fit'}
        </button>
        {tab('future', 'star', 'Future pieces', 'Future')}
        {tab('buy', 'bag', 'To buy')}
        {friendsButton}
        {newsButton}
        {accountButton}
        <button className="tohelp" aria-current={current('help')} onClick={() => leave('help')}>
          <Icon name="help" />
          Help
        </button>
      </nav>
      {newsOpen && <NewsPanel data={data} social={social} friends={friends} onPerson={openPerson} onFriends={() => leave('friends')} onClose={() => setNewsOpen(false)} />}
      <main>
        <div className="topbar">
          {todayButton}
          {ideasButton}
          {friendsButton}
          {newsButton}
          {accountButton}
        </div>
        {/* Photos that wait to be added live only in this page, so a reload would lose them. */}
        {update === 'newer' && online && !batch.rows.length && <UpdateNotice />}
        {!online && <p className="problem" role="status">You’re offline. {data.items ? 'You can look around, but changes can’t be saved.' : 'Your pieces show up as soon as you’re back online.'}</p>}
        {online && data.problem && (
          <p className="problem" role="alert">
            {data.items ? 'The newest version could not be loaded.' : 'Your wardrobe could not be loaded.'} {data.problem} <button className="quiet" onClick={() => void data.reload()}>Try again</button>
          </p>
        )}
        {view === 'today' ? (
          <Today
            data={data}
            onEdit={build}
            onBuild={(pieces) => build(blank(false, pieces))}
            onPiece={(id) => {
              setPiece(id)
              go('wardrobe')
            }}
            onAdd={() => go('wardrobe')}
            onCalendar={(day) => {
              setDay(day)
              setOutfitsTab('calendar')
              go('outfits')
            }}
          />
        ) : view === 'outfits' || view === 'post' ? (
          <Outfits data={data} tab={outfitsTab} day={day} onTab={setOutfitsTab} onEdit={build} onNew={() => build(blank(false, []))} />
        ) : view === 'ideas' ? (
          <Ideas data={data} onBuild={(idea, future) => build({ ...blank(future), idea: idea.id })} onEdit={build} />
        ) : view === 'friends' ? (
          <Friends data={data} social={social} friends={friends} onPerson={openPerson} onMe={() => go('profile')} onAsk={() => setAsking([])} />
        ) : view === 'person' && personId ? (
          <PersonPage key={personId} id={personId} social={social} friends={friends} onBack={() => (history.length > 1 ? history.back() : go('friends'))} onGone={() => go('friends')} />
        ) : view === 'news' ? (
          <NewsPage data={data} social={social} friends={friends} onPerson={openPerson} onFriends={() => go('friends')} />
        ) : view === 'future' ? (
          <Future data={data} tab={futureTab} onTab={setFutureTab} onNew={(pieces) => build(blank(true, pieces))} onEdit={build} />
        ) : view === 'buy' ? (
          <ToBuy data={data} onEdit={build} onNew={(pieces) => build(blank(true, pieces))} />
        ) : view === 'profile' ? (
          <Profile data={data} social={social} onPerson={openPerson} onEditFit={build} onSettings={() => go('settings')} />
        ) : view === 'settings' ? (
          <SettingsPage data={data} social={social} look={look} onSwitchLook={switchLook} account={account} section={section} onSection={openSection} onBack={() => go('profile')} />
        ) : view === 'help' ? (
          <Help key={helpWith} area={helpWith} />
        ) : view === 'photos' && data.items ? (
          <BatchPage batch={batch} data={data} onDone={() => go('wardrobe')} />
        ) : (
          <Wardrobe
            data={data}
            onBuild={(...pieces: Item[]) => build(blank(false, pieces.map((i) => i.id)))}
            onEdit={build}
            first={piece}
            waiting={batch.rows.length}
            onSeveral={(files) => {
              if (files) batch.start(files)
              go('photos')
            }}
          />
        )}
        <Version update={update} onHelp={() => leave('help')} wait={batch.rows.length ? 'A newer version is out. Add your new photos first, then update.' : undefined} />
        {sharing && <ShareSheet fit={sharing} data={data} onClose={() => setSharing(undefined)} />}
        {asking && (
          <AskSheet
            data={data}
            first={asking}
            onClose={(asked) => {
              setAsking(undefined)
              if (asked) go('profile')
            }}
          />
        )}
      </main>
    </div>
    </GuideProvider>
  )
}
