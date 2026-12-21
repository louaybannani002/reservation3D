import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import Login from './Login'
import type { BookingClient } from '../api/bookings'

afterEach(() => vi.unstubAllEnvs())
test('requests a PKCE email callback and verifies an emailed code', async () => {
  vi.stubEnv('VITE_TURNSTILE_ENABLED', 'false')
  const signInWithOtp = vi.fn().mockResolvedValue({ error: null })
  const verifyOtp = vi.fn().mockResolvedValue({ error: null })
  const client = { auth: { signInWithOtp, verifyOtp } } as unknown as BookingClient
  render(<Login client={client} />)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'guest@example.test' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send sign-in email' }))
  await screen.findByText(/Check your email/)
  expect(signInWithOtp).toHaveBeenCalledWith({ email: 'guest@example.test', options: { emailRedirectTo: `${window.location.origin}/auth/callback` } })
  fireEvent.change(screen.getByLabelText('Email code'), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Verify code' }))
  await waitFor(() => expect(verifyOtp).toHaveBeenCalledWith({ email: 'guest@example.test', token: '123456', type: 'email' }))
})
test('captcha flag fails closed when the public site key is absent', () => {
  vi.stubEnv('VITE_TURNSTILE_ENABLED', 'true')
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
  render(<Login client={{} as BookingClient} />)
  expect(screen.getByRole('button', { name: 'Send sign-in email' })).toBeDisabled()
  expect(screen.getByRole('alert')).toHaveTextContent('not configured')
})
