import { test, expect } from '@playwright/test'

test.describe('Lost Items', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/lost')
  })

  test('page heading, search, filters and item cards load', async ({ page }) => {
    await expect(page.getByRole('heading', { name: "Find what you've lost." })).toBeVisible()
    await expect(page.getByLabel('Search by item name or description')).toBeVisible()
    await expect(page.getByRole('group', { name: 'Item categories' })).toBeVisible()
    await expect(page.locator('.lost-item-card')).toHaveCount(6)

    const imageStates = await page.locator('.lost-item-image').evaluateAll((images) => (
      images.map((image) => ({
        alt: image.getAttribute('alt'),
        loaded: image.complete && image.naturalWidth > 0,
      }))
    ))
    expect(imageStates.every((image) => Boolean(image.alt) && image.loaded)).toBe(true)
  })

  test('autumn campus background is loaded', async ({ page }) => {
    const background = await page.locator('.lost-page-shell').evaluate((element) => (
      getComputedStyle(element, '::before').backgroundImage
    ))
    expect(background).toContain('campus-background')
  })

  test('layout, filters and navigation stay usable at supported viewport widths', async ({ page }) => {
    const widths = [1440, 1280, 1024, 768, 480, 375]

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      const layout = await page.evaluate(() => {
        const bounds = (selector) => {
          const element = document.querySelector(selector)
          const { left, right, width: elementWidth, height } = element.getBoundingClientRect()
          return { left, right, width: elementWidth, height }
        }
        const categoryScroller = document.querySelector('.lost-category-scroller')
        const pageContent = document.querySelector('.lost-page-content')
        return {
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: document.documentElement.clientWidth,
          pageContentWidth: pageContent.clientWidth,
          pageContentScrollWidth: pageContent.scrollWidth,
          heading: bounds('.lost-page-hero h1'),
          reportButton: bounds('.report-lost-button'),
          search: bounds('.lost-search-box'),
          categories: {
            ...bounds('.lost-category-scroller'),
            clientWidth: categoryScroller.clientWidth,
            scrollWidth: categoryScroller.scrollWidth,
            chipHeight: document.querySelector('.lost-filter-chip').getBoundingClientRect().height,
          },
          sort: bounds('.lost-sort-control'),
        }
      })

      expect(layout.documentWidth, `Document overflows at ${width}px`).toBeLessThanOrEqual(layout.viewportWidth + 2)
      expect(layout.pageContentScrollWidth, `Page content overflows at ${width}px`).toBeLessThanOrEqual(layout.pageContentWidth + 2)
      for (const control of [layout.heading, layout.reportButton, layout.search, layout.categories, layout.sort]) {
        expect(control.left, `Control starts outside the viewport at ${width}px`).toBeGreaterThanOrEqual(0)
        expect(control.right, `Control ends outside the viewport at ${width}px`).toBeLessThanOrEqual(width + 2)
      }
      expect(layout.categories.chipHeight).toBeGreaterThanOrEqual(width <= 720 ? 44 : 40)
      if (width <= 520) {
        expect(layout.categories.scrollWidth).toBeGreaterThan(layout.categories.clientWidth)
      }

      if (width <= 720) {
        await page.getByRole('button', { name: 'Open navigation menu' }).click()
        const mobileNavigation = page.getByRole('navigation', { name: 'Mobile navigation' })
        await expect(mobileNavigation.getByRole('link', { name: 'Login' })).toBeVisible()
        await page.getByRole('button', { name: 'Close navigation menu' }).click()
      } else {
        await expect(page.getByRole('link', { name: 'Login' })).toBeVisible()
      }

      await page.locator('.lost-item-card').first().hover()
      await page.waitForTimeout(240)
      const cardsOverlap = await page.locator('.lost-item-card').evaluateAll((cards) => (
        cards.some((first, index) => cards.slice(index + 1).some((second) => {
          const a = first.getBoundingClientRect()
          const b = second.getBoundingClientRect()
          return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
        }))
      ))
      expect(cardsOverlap, `Item cards overlap at ${width}px`).toBe(false)
    }
  })

  test('search narrows the list and the clear button restores it', async ({ page }) => {
    const search = page.getByLabel('Search by item name or description')
    await search.fill('headphones')
    await expect(page.getByRole('button', { name: 'View details for Wireless Headphones' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'View details for Black Backpack' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator('.lost-item-card')).toHaveCount(6)
  })

  test('category filtering only shows items in the selected category', async ({ page }) => {
    await page.getByRole('button', { name: 'Bags', exact: true }).click()
    await expect(page.getByRole('button', { name: 'View details for Black Backpack' })).toBeVisible()
    await expect(page.locator('.lost-item-card')).toHaveCount(1)
  })

  test('sort order changes the first visible item', async ({ page }) => {
    const sort = page.locator('.lost-sort-control select')
    await sort.selectOption('oldest')
    await expect(page.locator('.lost-item-card').first()).toHaveAttribute('aria-label', 'View details for Water Bottle')
    await sort.selectOption('newest')
    await expect(page.locator('.lost-item-card').first()).toHaveAttribute('aria-label', 'View details for Wireless Headphones')
  })

  test('no-results state and Clear filters are functional', async ({ page }) => {
    await page.getByLabel('Search by item name or description').fill('no-item-with-this-name')
    await expect(page.getByRole('heading', { name: 'No lost items found.' })).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.locator('.lost-item-card')).toHaveCount(6)
  })

  test('item details modal opens and closes with its close button', async ({ page }) => {
    await page.getByRole('button', { name: 'View details for Wireless Headphones' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Wireless Headphones' })).toBeVisible()
    await expect(dialog.getByText('Recovery support')).toBeVisible()
    await dialog.getByRole('button', { name: 'Close dialog' }).click()
    await expect(dialog).toBeHidden()
  })

  test('item details modal closes with Escape', async ({ page }) => {
    await page.getByRole('button', { name: 'View details for Black Backpack' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('lost report button displays the current unimplemented state honestly', async ({ page }) => {
    await page.getByRole('button', { name: 'Report Lost Item' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('The reporting form is not available yet.')
    await expect(dialog).toContainText('A report form will be added in a future update.')
  })
})
