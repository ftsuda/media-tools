// T090 — CropLab: upload imagem → arrastar seleção → baixar crop
// T091 — CropLab: preset vertical 9:16 → crop aplicado na proporção correta

import { test, expect, type Page } from '@playwright/test'
import path from 'path'

const PNG = path.join(process.cwd(), 'e2e', 'fixtures', 'test.png')

async function uploadImage(page: Page) {
  await page.goto('/crop')
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles(PNG)
  await expect(page.locator('canvas')).toBeVisible({ timeout: 10_000 })
}

async function dragSelection(page: Page) {
  const canvas = page.locator('canvas')
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Canvas não encontrado')

  // Drag from 10%→90% horizontally and 10%→90% vertically
  const x0 = box.x + box.width * 0.1
  const y0 = box.y + box.height * 0.1
  const x1 = box.x + box.width * 0.9
  const y1 = box.y + box.height * 0.9

  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move(x1, y1, { steps: 15 })
  await page.mouse.up()
}

// T090
test('T090 — upload imagem → arrastar seleção → baixar crop', async ({ page }) => {
  await uploadImage(page)
  await dragSelection(page)

  // After selection, "Baixar crop" button should appear
  const downloadBtn = page.getByRole('button', { name: /baixar crop/i })
  await expect(downloadBtn).toBeVisible({ timeout: 5_000 })

  const downloadPromise = page.waitForEvent('download')
  await downloadBtn.click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/\.(jpe?g|png)$/i)
})

// T091
test('T091 — preset 9:16 → proporção portrait aplicada à seleção', async ({ page }) => {
  await uploadImage(page)
  await dragSelection(page)

  // Ratio preset buttons appear only after a selection exists
  const btn916 = page.getByRole('button', { name: '9:16' })
  await expect(btn916).toBeVisible({ timeout: 5_000 })
  await btn916.click()

  // After 9:16, height must be greater than width (portrait)
  const wInput = page.getByRole('spinbutton', { name: /largura de saída/i })
  const hInput = page.getByRole('spinbutton', { name: /altura de saída/i })
  await expect(wInput).toBeVisible({ timeout: 3_000 })
  await expect(hInput).toBeVisible({ timeout: 3_000 })

  const w = Number(await wInput.inputValue())
  const h = Number(await hInput.inputValue())
  expect(h).toBeGreaterThan(w)
})
