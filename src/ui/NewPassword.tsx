import { type FormEvent, useState } from 'react'
import { supabase } from '../data/supabase'
import { messageOf } from './bits'

const PROBLEMS: Record<string, string> = {
  same_password: 'That is your password already. Choose a different one.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    setBusy(true)
    setProblem('')
    const { error } = await supabase!.auth.updateUser({ password })
    setBusy(false)
    if (error) setProblem(PROBLEMS[error.code ?? ''] ?? messageOf(error))
    else onDone()
  }

  return (
    <form className="stack" onSubmit={save}>
      <label>
        New password
        <input name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <p className="soft small">At least 8 characters.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <button className="main" disabled={busy}>{busy ? 'One moment…' : 'Save password'}</button>
    </form>
  )
}
