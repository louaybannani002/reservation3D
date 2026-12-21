import { useState } from 'react'
import type { FormEvent } from 'react'
import type { BookingClient } from '../api/bookings'
import Turnstile from './Turnstile'

export default function Login({ client }: { client: BookingClient }) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [otp, setOtp] = useState('')
  const [token, setToken] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const captchaEnabled = import.meta.env.VITE_TURNSTILE_ENABLED === 'true'
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''
  async function send(event: FormEvent) {
    event.preventDefault()
    if (busy || (captchaEnabled && (!siteKey || !token))) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client.auth.signInWithOtp({ email: email.trim(), options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        ...(captchaEnabled ? { captchaToken: token } : {}),
      } })
      if (error) setMessage('Could not send a sign-in email. Check your address and try again later.')
      else { setSentTo(email.trim()); setMessage('Check your email for a sign-in link or code. Open the link in this browser.') }
    } catch { setMessage('Connection lost. Please try again.') }
    finally { setBusy(false); setToken(''); setAttempt((value) => value + 1) }
  }
  async function verify(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const { error } = await client.auth.verifyOtp({ email: sentTo, token: otp.trim(), type: 'email' })
      if (error) setMessage('This code is invalid or expired. Request a new email.')
    } catch { setMessage('Connection lost. Please try again.') }
    finally { setBusy(false) }
  }
  return <section aria-labelledby="login-title" className="mt-8 space-y-4">
    <h2 id="login-title" className="text-2xl">Sign in to choose your seats</h2>
    <form onSubmit={(event) => { void send(event) }} className="grid gap-3">
      <label>Email<input className="block w-full rounded border bg-white p-3" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      {captchaEnabled && siteKey && <Turnstile key={attempt} siteKey={siteKey} onToken={setToken} />}
      {captchaEnabled && !siteKey && <p role="alert">Sign-in verification is not configured yet.</p>}
      <button className="rounded bg-teal-900 p-3 text-white disabled:opacity-50" disabled={busy || (captchaEnabled && (!siteKey || !token))}>Send sign-in email</button>
    </form>
    {sentTo && <form onSubmit={(event) => { void verify(event) }} className="grid gap-3">
      <label>Email code<input className="block w-full rounded border bg-white p-3" autoComplete="one-time-code" inputMode="numeric" required value={otp} onChange={(event) => setOtp(event.target.value)} /></label>
      <button className="rounded border p-3" disabled={busy}>Verify code</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>
}
