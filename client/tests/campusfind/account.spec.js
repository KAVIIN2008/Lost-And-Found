
import { test, expect } from '@playwright/test'
import { logoutThroughUi, registerThroughUi } from './helpers.js'

test.describe('Account and personal reports', () => {
  test('new account shows an empty personal reports state', async ({ page }) => {
    await registerThroughUi(page)
    await page.goto('/account')

    await expect(page.getByRole('heading', { name: 'Account details' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'My reports' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'You have no reports yet' })).toBeVisible()
    await expect(page.locator('.account-stat-card').first()).toContainText('0')
  })

  test('lost and found reports can be saved and handover status persists', async ({ page }) => {
    // Register a Student account.
    await registerThroughUi(page)
    await page.goto('/account')

    // Create a Lost report.
    await page.getByRole('button', { name: 'Add report' }).click()
    await page.getByLabel('Report type').selectOption('LOST')
    await page.getByLabel('Item name').fill('QA Lost Backpack')
    await page.getByLabel('Category').selectOption('Bags')
    await page.getByLabel('Location').fill('QA Test Library')
    await page.getByLabel('Description').fill(
      'A synthetic report created by the isolated Playwright test.',
    )
    await page.getByRole('button', { name: 'Save report' }).click()

    await expect(page.getByRole('heading', { name: 'QA Lost Backpack' })).toBeVisible()
    await expect(page.getByText('Still missing')).toBeVisible()

    // Navigate to the public Lost page.
    await page.goto('/lost')
    await page.getByLabel('Search by item name or description').fill('QA Lost Backpack')

    // Verify that the Lost report appears publicly.
    await expect(
      page.getByRole('button', { name: 'View details for QA Lost Backpack' }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Bags', exact: true }).click()

    await expect(
      page.getByRole('button', { name: 'View details for QA Lost Backpack' }),
    ).toBeVisible()

    await page.locator('.lost-sort-control select').selectOption('oldest')

    // Mark the Lost report as returned.
    await page.goto('/account')

    await page.getByRole('button', { name: 'Mark as returned to me' }).click()
    await expect(page.getByText('Returned to owner', { exact: true })).toBeVisible()

    // A returned report should disappear from public listings.
    await page.goto('/lost')
    await page.getByLabel('Search by item name or description').fill('QA Lost Backpack')

    await expect(
      page.getByRole('heading', { name: 'No lost items found.' }),
    ).toBeVisible()

    // Create a Found report.
    await page.goto('/account')

    await page.getByRole('button', { name: 'Add report' }).click()
    await page.getByLabel('Report type').selectOption('FOUND')
    await page.getByLabel('Item name').fill('QA Found Headphones')
    await page.getByLabel('Category').selectOption('Electronics')
    await page.getByLabel('Location').fill('QA Test Canteen')
    await page.getByLabel('Description').fill(
      'A second synthetic report for status testing.',
    )
    await page.getByRole('button', { name: 'Save report' }).click()

    await expect(page.getByRole('heading', { name: 'QA Found Headphones' })).toBeVisible()
    await expect(page.getByText('Awaiting handover')).toBeVisible()

    // Verify that the Found report appears publicly.
    await page.goto('/found')
    await page.getByLabel('Search found items by name or description').fill('QA Found Headphones')

    await expect(
      page.getByRole('button', { name: 'View details for QA Found Headphones' }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Electronics', exact: true }).click()

    await expect(
      page.getByRole('button', { name: 'View details for QA Found Headphones' }),
    ).toBeVisible()

    await page.locator('.found-sort-control select').selectOption('oldest')

    // Mark the Found report as handed over.
    await page.goto('/account')

    await page.getByRole('button', { name: 'Mark as handed over' }).click()
    await expect(page.getByText('Handed over', { exact: true })).toBeVisible()

    // A handed-over report should disappear from public listings.
    await page.goto('/found')
    await page.getByLabel('Search found items by name or description').fill('QA Found Headphones')

    await expect(
      page.getByRole('heading', { name: 'No found items available.' }),
    ).toBeVisible()

    // Verify both report statuses persist after refresh.
    await page.goto('/account')
    await page.reload()

    await expect(page.getByText('Returned to owner', { exact: true })).toBeVisible()
    await expect(page.getByText('Handed over', { exact: true })).toBeVisible()
    await expect(page.locator('.account-stat-card').nth(0)).toContainText('2')
    await expect(page.locator('.account-stat-card').nth(3)).toContainText('2')

    // Verify personal report filters.
    await page.getByRole('button', { name: 'Found by me' }).click()

    await expect(page.getByRole('heading', { name: 'QA Found Headphones' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'QA Lost Backpack' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Lost by me' }).click()

    await expect(page.getByRole('heading', { name: 'QA Lost Backpack' })).toBeVisible()
  })

  test("a second user cannot see the first user's personal reports", async ({ page }) => {
    await registerThroughUi(page)
    await page.goto('/account')

    await page.getByRole('button', { name: 'Add report' }).click()
    await page.getByLabel('Item name').fill('Private QA Item')
    await page.getByLabel('Category').selectOption('Books')
    await page.getByLabel('Location').fill('QA Test Room')
    await page.getByLabel('Description').fill(
      'Must remain visible only to the account that created it.',
    )
    await page.getByRole('button', { name: 'Save report' }).click()

    await expect(page.getByRole('heading', { name: 'Private QA Item' })).toBeVisible()

    // Verify that another account cannot access the first user's reports.
    await logoutThroughUi(page)
    await registerThroughUi(page, 'FACULTY')
    await page.goto('/account')

    await expect(page.getByRole('heading', { name: 'You have no reports yet' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Private QA Item' })).toHaveCount(0)
  })
})
