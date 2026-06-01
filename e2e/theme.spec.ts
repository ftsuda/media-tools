// T094 — Tema: toggle dark/light persiste ao recarregar a página

import { test, expect } from '@playwright/test'

test('T094 — toggle tema dark→light persiste após reload', async ({ page }) => {
  await page.goto('/')

  // Default theme is dark
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark')

  // Click the theme toggle button
  await page.getByRole('button', { name: /alternar tema/i }).click()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')

  // Reload — localStorage should restore "light"
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')
})

test('T094b — toggle de volta para dark persiste após reload', async ({ page }) => {
  await page.goto('/')

  // Start dark, switch to light, then back to dark
  await page.getByRole('button', { name: /alternar tema/i }).click()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')

  await page.getByRole('button', { name: /alternar tema/i }).click()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark')
})
