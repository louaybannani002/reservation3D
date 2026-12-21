import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

vi.mock('./lib/supabase', () => ({ supabase: null }))
afterEach(() => window.history.replaceState({}, '', '/'))

test('renders the public landing page without requiring service credentials', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: "L'Aromate Reservations" })).toBeVisible()
  expect(screen.getByText(/online seat reservations are coming soon/i)).toBeVisible()
  expect(screen.queryByRole('button', { name: /reserve|book/i })).not.toBeInTheDocument()
})

test('protected route never renders seat data without configured authentication', () => {
  window.history.replaceState({}, '', '/reservations')
  render(<App />)
  expect(screen.getByRole('status')).toHaveTextContent('sign-in is not available')
  expect(screen.queryByRole('list', { name: 'Seat availability' })).not.toBeInTheDocument()
})
