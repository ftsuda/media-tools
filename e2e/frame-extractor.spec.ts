// T088 — Frame Extractor: upload vídeo → capturar frame manual → download JPEG
// T089 — Frame Extractor: extração automática (5 frames) → selecionar → download

import { test, expect, type Page } from '@playwright/test'
import path from 'path'

const VIDEO = path.join(process.cwd(), 'e2e', 'fixtures', 'test.webm')

async function uploadVideo(page: Page) {
  await page.goto('/frames')
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles(VIDEO)
  // Wait for video player controls to appear (indicates media loaded)
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({ timeout: 15_000 })
}

// T088
test('T088 — upload vídeo → capturar frame manual → download', async ({ page }) => {
  await uploadVideo(page)

  // Wait for at least HAVE_CURRENT_DATA so drawImage has content
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v !== null && v.readyState >= 2
  }, { timeout: 10_000 }).catch(() => { /* proceed anyway — static frame acceptable */ })

  // Capture a frame
  await page.getByRole('button', { name: /capturar frame/i }).click()

  // Frame should appear in the grid
  const frameList = page.getByRole('list', { name: /frames capturados/i })
  await expect(frameList).toBeVisible({ timeout: 8_000 })
  const firstFrame = page.getByRole('button', { name: /frame em/i }).first()
  await expect(firstFrame).toBeVisible({ timeout: 5_000 })

  // Select the frame
  await firstFrame.click()

  // Download button must appear and trigger a download
  const downloadBtn = page.getByRole('button', { name: /baixar frame/i })
  await expect(downloadBtn).toBeVisible({ timeout: 3_000 })

  const downloadPromise = page.waitForEvent('download')
  await downloadBtn.click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/\.(jpe?g|png)$/i)
})

// T089
test('T089 — extração automática (3 frames) → grid com 3 itens', async ({ page }) => {
  await uploadVideo(page)

  // Wait for video to be at least minimally loaded
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v !== null && v.readyState >= 2
  }, { timeout: 10_000 }).catch(() => { /* proceed anyway */ })

  // Set frame count to 3 (minimum, most reliable for short video)
  const countInput = page.getByRole('spinbutton', { name: /número de frames/i })
  await countInput.fill('3')

  // Click extract
  await page.getByRole('button', { name: /extrair frames/i }).click()

  // Wait for 3 frame buttons to appear (each frame is a button with "Frame em XX:XX.XXX")
  await expect(page.getByRole('button', { name: /frame em/i })).toHaveCount(3, { timeout: 30_000 })

  // Verify list is visible
  await expect(page.getByRole('list', { name: /frames capturados/i })).toBeVisible()
})
