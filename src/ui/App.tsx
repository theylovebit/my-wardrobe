import { useEffect, useMemo, useState } from 'react'
import { LocalStore } from '../data/local'
import { LocalSocial } from '../data/local-social'
import { SupabaseSocial } from '../data/social'
import { clearShelves } from '../data/shelf'
import { cameToReset, storedUser, supabase, SupabaseStore } from '../data/supabase'
import { Home } from './Home'
import { DropArea } from './Pictures'
import { NewPassword } from './NewPassword'
import { SignIn } from './SignIn'
import { useUpdate } from './useUpdate'

const local = supabase ? null : new LocalStore()
const localSocial = new LocalSocial()
/** Shows the tests what someone gets to see after signing in for the first time. */
const FIRST = new URLSearchParams(location.search).has('first')

export function App() {
  // Undefined until it is known. Someone who signed in before gets in at once, also without a connection.
  const [user, setUser] = useState(() => storedUser() ?? undefined)
  const [known, setKnown] = useState(false)
  const [resetting, setResetting] = useState(cameToReset)

  const update = useUpdate()

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Without a connection there may be no session, although the person never signed out.
      setUser(session?.user ?? storedUser() ?? undefined)
      setKnown(true)
      if (event === 'SIGNED_OUT') void clearShelves()
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = user?.id
  const store = useMemo(() => (supabase && userId ? new SupabaseStore(supabase, userId) : local), [userId])

  const social = useMemo(() => (supabase && userId ? new SupabaseSocial(supabase, userId) : localSocial), [userId])

  if (user && resetting && known)
    return (
      <main className="signin">
        <h1>New password</h1>
        <p className="soft">Choose a new password for {user.email}.</p>
        <NewPassword onDone={() => setResetting(false)} />
      </main>
    )
  if (store && !resetting) return <><Home key={userId ?? 'local'} store={store} social={social} update={update} account={user ? { email: user.email, signOut: () => void supabase!.auth.signOut({ scope: 'local' }) } : undefined} isNew={user ? true : FIRST} /><DropArea /></>
  return known ? <SignIn update={update} /> : <p className="center soft">Opening your wardrobe…</p>
}
