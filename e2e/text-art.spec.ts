// T092 — TextArt: upload imagem → adicionar texto (canvas) → exportar frame PNG
// T093 — TextArt: upload vídeo → exportar → download

import { test, expect } from '@playwright/test'
import path from 'path'
import { analyzeRecording, assertRecordingPlaysContent } from './recordingAnalysis'

const PNG = path.join(process.cwd(), 'e2e', 'fixtures', 'test.png')
const VIDEO = path.join(process.cwd(), 'e2e', 'fixtures', 'test.webm')

// T092
test('T092 — upload imagem → salvar frame → download PNG', async ({ page }) => {
  await page.goto('/textart')
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles(PNG)

  // Canvas and save button must appear
  await expect(page.locator('canvas')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: /salvar frame/i })).toBeVisible({ timeout: 5_000 })

  // Default format is PNG — trigger save and capture download
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: /salvar frame/i }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/\.png$/i)
})

// T093 — sem trecho marcado, a exportação abrange a mídia inteira; não há mais
// "parar", porque a exportação não acompanha o tempo real do vídeo.
test('T093 — upload vídeo → exportar → download vídeo', async ({ page }) => {
  await page.goto('/textart')
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles(VIDEO)

  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })
  const exportBtn = page.getByRole('button', { name: /exportar vídeo/i })
  await expect(exportBtn).toBeVisible({ timeout: 5_000 })

  // Check "Sem áudio" to avoid audio-track dependency
  const noAudioCheckbox = page.getByRole('checkbox', { name: /sem áudio/i })
  await noAudioCheckbox.check()

  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
  await exportBtn.click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/\.(webm|mp4)$/i)

  // A gravação do canvas precisa conter o vídeo de verdade (não vazio/preto)
  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info, { minDuration: 0.3, maxDuration: 2.8 })
})
