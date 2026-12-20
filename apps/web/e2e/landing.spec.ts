import { expect, test } from '@playwright/test'

test('loads the landing page and supports a direct SPA URL', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/reservations')
  await expect(page).toHaveTitle("L'Aromate Reservations")
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("L'Aromate Reservations")
  await expect(page.getByRole('main')).toHaveCSS('display', 'grid')
  expect(errors).toEqual([])
})
