import { test, expect } from '@playwright/test'

test('app carrega e exibe o título', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /media tools/i })).toBeVisible()
})
