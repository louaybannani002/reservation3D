import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 2 })

test('renders the procedural interior, lighting modes and low-power diagnostics', async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto('/walkthrough?debug=1')
  await expect(page.getByTestId('scene-container')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  await expect(page.locator('canvas')).toBeVisible()
  await expect.poll(async () => Number(await page.getByTestId('draw-calls').textContent())).toBeGreaterThan(0)
  const normalCalls = Number(await page.getByTestId('draw-calls').textContent())
  expect(Number(await page.getByTestId('scene-dpr').textContent())).toBeLessThanOrEqual(1.5)
  expect(Number(await page.getByTestId('scene-dpr').textContent())).toBe(1.5)
  await page.screenshot({ path: testInfo.outputPath('daylight.png') })
  await page.getByLabel('Lighting').selectOption('evening')
  await page.screenshot({ path: testInfo.outputPath('evening.png') })
  await page.getByLabel('Low power').check()
  await expect(page.getByTestId('scene-dpr')).toHaveText('1.00')
  await expect.poll(async () => Number(await page.getByTestId('draw-calls').textContent())).toBeLessThan(normalCalls)
  await page.getByLabel('Low power').uncheck()
  await expect(page.getByTestId('scene-dpr')).toHaveText('1.50')
  expect(errors).toEqual([])
  const bounds = await page.locator('canvas').boundingBox()
  if (!bounds) throw new Error('Canvas has no visible bounds')
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width / 2 + 100, bounds.y + bounds.height / 2 + 40, { steps: 10 })
  await page.mouse.up()
  await expect(page.getByTestId('scene-debug')).toContainText('FPS: 0 (idle)', { timeout: 15_000 })
  const canvas = await page.locator('canvas').elementHandle()
  await page.getByRole('button', { name: 'Reset view' }).click()
  await expect(page.getByTestId('scene-container')).toHaveAttribute('data-ready', 'true')
  expect(await canvas?.evaluate((element) => element.isConnected)).toBe(true)
  expect(errors).toEqual([])
})

test('shows an accessible fallback when WebGL cannot start', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
        if (kind === 'webgl2' || kind === 'webgl' || kind === 'experimental-webgl') return null
        return Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await page.goto('/walkthrough')
  await expect(page.getByRole('alert')).toContainText(/3D view could not start|WebGL 2 is unavailable/)
  await expect(page.getByRole('link', { name: 'View seat availability' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})
