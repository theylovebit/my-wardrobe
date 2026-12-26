import { type FormEvent, useState } from 'react'
import { linkFailed, supabase } from '../data/supabase'
import { Drawn, messageOf } from './bits'

type Mode = 'in' | 'new' | 'forgot'
const TEXTS: Record<Mode, { intro: string; submit: string }> = {
  in: { intro: 'Sign in to see your pieces.', submit: 'Sign in' },
  new: { intro: 'Create your login. Only you can see your pieces.', submit: 'Create login' },
  forgot: { intro: 'Enter your email, and we’ll send you a link to choose a new password.', submit: 'Send the link' },
}
const PROBLEMS: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check them and try again.',
  email_not_confirmed: 'Open the link we sent to your email first, then sign in here.',
  over_email_send_rate_limit: 'Too many emails were sent just now. Try again in an hour.',
}

export function SignIn() {
  const [mode, setMode] = useState<Mode>('in')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(linkFailed ? 'That link has expired or was used already. You can ask for a new one below.' : '')
  const home = location.origin + import.meta.env.BASE_URL

  async function run(form: FormData): Promise<string> {
    const { auth } = supabase!
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))
    if (mode === 'forgot') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: home })
      if (error) throw error
      return 'If there is a login for this email, a link is on its way. It can take a minute, and may land in spam.'
    }
    const { data, error } = mode === 'new' ? await auth.signUp({ email, password, options: { emailRedirectTo: home } }) : await auth.signInWithPassword({ email, password })
    if (error) throw error
    return data.session ? '' : 'Almost there. Open the link we sent to your email, then sign in here.'
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setNote('')
    try {
      setNote(await run(form))
    } catch (err) {
      setNote(PROBLEMS[(err as { code?: string }).code ?? ''] ?? messageOf(err))
    }
    setBusy(false)
  }

  const change = (to: Mode) => {
    setMode(to)
    setNote('')
  }
  return (
    <form className="signin" onSubmit={submit}>
      <Drawn pieces={['pullover', 'jacket', 'sneakers']} />
      <h1>My Wardrobe</h1>
      <p className="soft">{TEXTS[mode].intro}</p>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      {mode !== 'forgot' && (
        <label>
          Password
          <input name="password" type="password" autoComplete={mode === 'new' ? 'new-password' : 'current-password'} minLength={8} required />
        </label>
      )}
      {note && <p role="status">{note}</p>}
      <button className="main" disabled={busy}>{busy ? 'One moment…' : TEXTS[mode].submit}</button>
      {mode === 'in' && <button type="button" className="link" onClick={() => change('forgot')}>Forgot your password?</button>}
      <button type="button" className="quiet" onClick={() => change(mode === 'in' ? 'new' : 'in')}>
        {mode === 'in' ? 'Create a login' : mode === 'new' ? 'I already have a login' : 'Back to sign in'}
      </button>
    </form>
  )
}
