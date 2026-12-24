import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1000, height: 760 } })
test('gallery renders every model, all table sizes, mobile glass and moving doors', async ({ page }, info) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto('/dev/gallery')
  await expect(page.getByTestId('gallery')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  const canvas = page.locator('canvas')
  await expect(canvas).toBeVisible()
  for (const model of ['Chair', 'DiningTable', 'Banquette', 'DividerScreen', 'FlutedColumn', 'Bar', 'Entrance']) {
    await page.getByLabel('Component', { exact: true }).selectOption(model)
    await expect(page.getByTestId('gallery')).toHaveAttribute('data-model', model)
    if (model === 'DiningTable') for (const count of ['2', '6', '4']) {
      await page.getByLabel('Seats', { exact: true }).selectOption(count)
      await expect(page.getByLabel('Seats', { exact: true })).toHaveValue(count)
    }
    if (model === 'DividerScreen') {
      await page.getByLabel('Mobile divider').check()
      await expect(page.getByLabel('Mobile divider')).toBeChecked()
      await page.getByLabel('Mobile divider').uncheck()
    }
    await expect(page.getByText(/FPS: 0 \(idle\)/)).toBeVisible({ timeout: 30_000 })
    await page.screenshot({ path: info.outputPath(`${model}.png`) })
    if (model === 'Entrance') {
      const closed = await canvas.screenshot()
      await page.getByRole('button', { name: 'Open doors' }).click()
      await expect(page.getByRole('button', { name: 'Close doors' })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByText(/FPS: 0 \(idle\)/)).toBeVisible({ timeout: 30_000 })
      const opened = await canvas.screenshot()
      expect(opened.equals(closed)).toBe(false)
      await page.screenshot({ path: info.outputPath('Entrance-open.png') })
      await page.getByRole('button', { name: 'Close doors' }).click()
    }
    expect(errors).toEqual([])
  }
  await page.getByLabel('Component', { exact: true }).selectOption('Chair')
  await expect(page.getByTestId('gallery')).toHaveAttribute('data-model', 'Chair')
  expect(errors).toEqual([])
})
