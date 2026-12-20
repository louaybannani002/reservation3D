import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'

test('renders the public landing page without requiring service credentials', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: "L'Aromate Reservations" })).toBeVisible()
  expect(screen.getByText(/online seat reservations are coming soon/i)).toBeVisible()
  expect(screen.queryByRole('button', { name: /reserve|book/i })).not.toBeInTheDocument()
})
