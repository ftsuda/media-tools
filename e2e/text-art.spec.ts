// T092 — TextArt: upload imagem → adicionar texto (canvas) → exportar frame PNG
// T093 — TextArt: upload vídeo → iniciar gravação → parar → download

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

// T093
test('T093 — upload vídeo → gravar → parar → download vídeo', async ({ page }) => {
  await page.goto('/textart')
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles(VIDEO)

  // Canvas and recording controls must appear
  await expect(page.locator('canvas')).toBeVisible({ timeout: 15_000 })
  const startBtn = page.getByRole('button', { name: /iniciar gravação/i })
  await expect(startBtn).toBeVisible({ timeout: 5_000 })

  // Check "Sem áudio" to avoid audio-track dependency
  const noAudioCheckbox = page.getByRole('checkbox', { name: /sem áudio/i })
  await noAudioCheckbox.check()

  // Start recording → button switches to "Parar"
  await startBtn.click()
  const stopBtn = page.getByRole('button', { name: /parar gravação/i })
  await expect(stopBtn).toBeVisible({ timeout: 5_000 })

  // Let recorder run for 600 ms, then stop
  await page.waitForTimeout(600)

  const downloadPromise = page.waitForEvent('download')
  await stopBtn.click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/\.(webm|mp4|mkv)$/i)

  // A gravação do canvas precisa conter o vídeo de verdade (não vazio/preto)
  const info = await analyzeRecording(page, download)
  assertRecordingPlaysContent(info, { minDuration: 0.3, maxDuration: 2.8 })
})
