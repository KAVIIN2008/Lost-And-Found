import { Buffer } from 'node:buffer'
import { test, expect } from '@playwright/test'

const onePixelPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a7sAAAAASUVORK5CYII=',
  'base64',
)

test.describe('Found Items', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/found')
  })

  test('page heading, search, categories and item cards load', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Someone found something.' })).toBeVisible()
    await expect(page.getByLabel('Search found items by name or description')).toBeVisible()
    await expect(page.locator('.found-item-card')).toHaveCount(6)
    const imageStates = await page.locator('.found-item-card img').evaluateAll((images) => (
      images.map((image) => ({
        alt: image.getAttribute('alt'),
        loaded: image.complete && image.naturalWidth > 0,
      }))
    ))
    expect(imageStates.every((image) => Boolean(image.alt) && image.loaded)).toBe(true)
  })

  test('green campus collection background is loaded', async ({ page }) => {
    const background = await page.locator('.found-page-shell').evaluate((element) => (
      getComputedStyle(element, '::before').backgroundImage
    ))
    expect(background).toContain('found-campus-bg')
  })

  test('search and category filters work', async ({ page }) => {
    await page.getByLabel('Search found items by name or description').fill('bottle')
    await expect(page.getByRole('button', { name: 'View details for Water Bottle' })).toBeVisible()
    await expect(page.locator('.found-item-card')).toHaveCount(1)
    await page.getByLabel('Search found items by name or description').fill('')
    await page.getByRole('button', { name: 'Bags', exact: true }).click()
    await expect(page.getByRole('button', { name: 'View details for Black Backpack' })).toBeVisible()
    await expect(page.locator('.found-item-card')).toHaveCount(1)
  })

  test('sorting switches between oldest and newest found records', async ({ page }) => {
    const sort = page.locator('.found-sort-control select')
    await sort.selectOption('oldest')
    await expect(page.locator('.found-item-card').first()).toHaveAttribute('aria-label', 'View details for Wristwatch')
    await sort.selectOption('newest')
    await expect(page.locator('.found-item-card').first()).toHaveAttribute('aria-label', 'View details for Wireless Headphones')
  })

  test('found item details explain the current ownership-verification limitation', async ({ page }) => {
    await page.getByRole('button', { name: 'View details for Wireless Headphones' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Ownership verification')
    await expect(dialog).toContainText('not available yet')
    await expect(dialog.getByRole('button', { name: 'Claim Item' })).toBeDisabled()
  })

  test('found report modal rejects a non-image file', async ({ page }) => {
    await page.getByRole('button', { name: 'Report Found Item' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Choose an item image from this device').setInputFiles({
      name: 'not-an-image.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    })
    await expect(dialog.getByRole('alert')).toContainText('Choose an image file')
    await expect(dialog.getByRole('button', { name: 'Prepare report' })).toBeDisabled()
  })

  test('GPS permission works but the UI does not claim a report was submitted', async ({ page, context, baseURL }) => {
    await context.grantPermissions(['geolocation'], { origin: baseURL })
    await context.setGeolocation({ latitude: 11.0168, longitude: 76.9558 })
    await page.getByRole('button', { name: 'Report Found Item' }).click()
    const dialog = page.getByRole('dialog')

    await dialog.getByLabel('Choose an item image from this device').setInputFiles({
      name: 'qa-item.png',
      mimeType: 'image/png',
      buffer: onePixelPng,
    })
    await dialog.getByLabel('Item name').fill('QA Test Water Bottle')
    await dialog.getByLabel('Category').selectOption('Accessories')
    await dialog.getByLabel('Description').fill('A test-only item for a local E2E run.')
    await dialog.getByLabel('Where was it found?').fill('QA Test Hall')
    await dialog.getByRole('button', { name: 'Allow location' }).click()
    await expect(dialog.getByText('Device location permission granted.')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Prepare report' })).toBeEnabled()
    await dialog.getByRole('button', { name: 'Prepare report' }).click()
    await expect(dialog.locator('.found-report-status')).toContainText('Nothing has been submitted.')
    await expect(dialog).toContainText('Report uploads are not connected yet.')
  })
})
