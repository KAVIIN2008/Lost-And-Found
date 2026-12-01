import { expect } from '@playwright/test'

export function uniqueEmail(prefix = 'campusfind-e2e') {
  const suffix = Date.now() + '-' + Math.random().toString(16).slice(2)
  return prefix + '-' + suffix + '@example.test'
}

export function createTestUser(role = 'STUDENT') {
  return {
    fullName: role === 'FACULTY' ? 'QA Faculty Member' : 'QA Campus Student',
    email: uniqueEmail(role.toLowerCase()),
    password: 'CampusFind-E2E-Password-2026!',
    role,
  }
}

export async function registerThroughUi(page, role = 'STUDENT') {
  const user = createTestUser(role)
  await page.goto('/register')
  await page.getByLabel('Full name').fill(user.fullName)
  await page.getByLabel('Account type').selectOption(user.role)
  await page.getByLabel('Email address').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/$/)
  return user
}

export async function logoutThroughUi(page) {
  await page.getByRole('button', { name: 'Open profile menu' }).click()
  await page.getByRole('button', { name: /log out/i }).click()
  await expect(page.getByRole('link', { name: 'Login' })).toBeVisible()
}
