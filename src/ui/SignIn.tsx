import { type FormEvent, useState } from 'react'
import { supabase } from '../data/supabase'
import { messageOf } from './bits'

export function SignIn() {
  const [isNew, setNew] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const login = { email: String(form.get('email')).trim(), password: String(form.get('password')) }
    setBusy(true)
    setNote('')
    const { data, error } = isNew
      ? await supabase!.auth.signUp({ ...login, options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL } })
      : await supabase!.auth.signInWithPassword(login)
    setBusy(false)
    if (error) setNote(error.code === 'invalid_credentials' ? 'That email and password don’t match. Check them and try again.' : error.code === 'email_not_confirmed' ? 'Open the link we sent to your email first, then sign in here.' : messageOf(error))
    else if (!data.session) setNote('Almost there. Open the link we sent to your email, then sign in here.')
  }

  return (
    <form className="signin" onSubmit={submit}>
      <h1>My Wardrobe</h1>
      <p className="soft">{isNew ? 'Create your login. Only you can see your pieces.' : 'Sign in to see your pieces.'}</p>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} minLength={8} required />
      </label>
      {note && <p role="status">{note}</p>}
      <button className="main" disabled={busy}>
        {busy ? 'One moment…' : isNew ? 'Create login' : 'Sign in'}
      </button>
      <button type="button" className="quiet" onClick={() => { setNew(!isNew); setNote('') }}>
        {isNew ? 'I already have a login' : 'Create a login'}
      </button>
    </form>
  )
}
