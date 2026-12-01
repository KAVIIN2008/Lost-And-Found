import { test, expect } from '@playwright/test'

const publicRoutes = ['/', '/lost', '/found', '/login', '/register']

test.describe('Browser console and network health', () => {
  for (const route of publicRoutes) {
    test(route + ' has no unhandled browser errors or HTTP 5xx responses', async ({ page }) => {
      const pageErrors = []
      const consoleErrors = []
      const serverErrors = []

      page.on('pageerror', (error) => pageErrors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text())
      })
      page.on('response', (response) => {
        if (response.status() >= 500) {
          serverErrors.push(response.status() + ' ' + response.url())
        }
      })

      await page.goto(route)
      await expect(page.locator('h1')).toBeVisible()
      await page.waitForLoadState('networkidle')

      expect(pageErrors, 'Uncaught page errors on ' + route).toEqual([])
      expect(serverErrors, 'HTTP 5xx responses on ' + route).toEqual([])
      expect(consoleErrors, 'Console errors on ' + route).toEqual([])
    })
  }
})
