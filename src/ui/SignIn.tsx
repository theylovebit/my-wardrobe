import { type FormEvent, useEffect, useState } from 'react'
import { googleIsOn, linkFailed, notInvited, supabase } from '../data/supabase'
import { type Update, Version } from './useUpdate'
import { Legal, Drawn, messageOf } from './bits'

type Mode = 'in' | 'forgot'
const TEXTS: Record<Mode, { intro: string; submit: string }> = {
  in: { intro: 'Sign in to see your pieces.', submit: 'Sign in' },
  forgot: { intro: 'Enter your email, and we’ll send you a link to choose a new password.', submit: 'Send the link' },
}
const PROBLEMS: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check them and try again.',
  email_not_confirmed: 'Open the link we sent to your email first, then sign in here.',
  over_email_send_rate_limit: 'Too many emails were sent just now. Try again in an hour.',
}

export function SignIn({ update }: { update: Update }) {
  const [mode, setMode] = useState<Mode>('in')
  const [busy, setBusy] = useState(false)
  const [google, setGoogle] = useState(false)
  useEffect(() => void googleIsOn().then(setGoogle), [])
  const [note, setNote] = useState(notInvited ? 'That Google account isn’t on the invite list. Ask the friend who sent you the link to add its email address.' : linkFailed ? 'That link has expired or was used already. You can ask for a new one below.' : '')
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
    const { error } = await auth.signInWithPassword({ email, password })
    if (error) throw error
    return ''
  }

  async function withGoogle() {
    setNote('')
    const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: home, queryParams: { prompt: 'select_account' } } })
    if (error) setNote(messageOf(error))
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
      {google && mode === 'in' && (
        <>
          <button type="button" className="main" onClick={() => void withGoogle()}>Continue with Google</button>
          <p className="soft small">New here? You need an invite first. Or sign in with your email and password:</p>
        </>
      )}
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      {mode !== 'forgot' && (
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" minLength={8} required />
        </label>
      )}
      {note && <p role="status">{note}</p>}
      <button className={google && mode === 'in' ? 'quiet' : 'main'} disabled={busy}>{busy ? 'One moment…' : TEXTS[mode].submit}</button>
      {mode === 'in' && <button type="button" className="link" onClick={() => change('forgot')}>Forgot your password?</button>}
      {mode === 'forgot' && <button type="button" className="quiet" onClick={() => change('in')}>Back to sign in</button>}
      <Legal />
      <Version update={update} />
    </form>
  )
}
