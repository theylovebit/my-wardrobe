import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'
import { LocalStore } from '../data/local'
import { cameToReset, supabase, SupabaseStore } from '../data/supabase'
import { SignIn } from './SignIn'
import { Home } from './Home'
import { NewPassword } from './NewPassword'

const local = supabase ? null : new LocalStore()

export function App() {
  const [session, setSession] = useState<Session | null>()
  const [resetting, setResetting] = useState(cameToReset)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  const store = useMemo(() => (supabase && userId ? new SupabaseStore(supabase, userId) : local), [userId])

  if (session && resetting)
    return (
      <main className="signin">
        <h1>New password</h1>
        <p className="soft">Choose a new password for {session.user.email}.</p>
        <NewPassword onDone={() => setResetting(false)} />
      </main>
    )
  if (store) return <Home key={userId ?? 'local'} store={store} account={session ? { email: session.user.email, signOut: () => void supabase!.auth.signOut({ scope: 'local' }) } : undefined} />
  return session === undefined ? <p className="center soft">Opening your wardrobe…</p> : <SignIn />
}
