import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'
import { LocalStore } from '../data/local'
import { supabase, SupabaseStore } from '../data/supabase'
import { SignIn } from './SignIn'
import { Wardrobe } from './Wardrobe'

const local = supabase ? null : new LocalStore()

export function App() {
  const [session, setSession] = useState<Session | null>()

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  const store = useMemo(() => (supabase && userId ? new SupabaseStore(supabase, userId) : local), [userId])

  if (store) return <Wardrobe key={userId ?? 'local'} store={store} email={session?.user.email} onSignOut={supabase ? () => void supabase!.auth.signOut({ scope: 'local' }) : undefined} />
  return session === undefined ? <p className="center soft">Opening your wardrobe…</p> : <SignIn />
}
