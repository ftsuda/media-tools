// T095 — Navegação: trocar entre abas preserva estado da aba anterior (mídia carregada)

import { test, expect } from '@playwright/test'
import path from 'path'

const VIDEO = path.join(process.cwd(), 'e2e', 'fixtures', 'test.webm')
const PNG = path.join(process.cwd(), 'e2e', 'fixtures', 'test.png')

test('T095a — vídeo no Frame Extractor permanece após navegar para CropLab e voltar', async ({ page }) => {
  // Load video in Frame Extractor
  await page.goto('/frames')
  await page.locator('input[type="file"]').setInputFiles(VIDEO)
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({ timeout: 15_000 })

  // Navigate to CropLab
  await page.getByRole('link', { name: 'CropLab' }).click()
  await expect(page.getByText(/imagem|clique para selecionar/i)).toBeVisible({ timeout: 5_000 })

  // Navigate back to Frame Extractor — mediaStore.file still has the video File
  await page.getByRole('link', { name: 'Frame Extractor' }).click()

  // The page restores from mediaStore — capture button must be visible again
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({ timeout: 15_000 })
})

test('T095b — imagem no CropLab permanece após navegar para TextArt e voltar', async ({ page }) => {
  // Load image in CropLab
  await page.goto('/crop')
  await page.locator('input[type="file"]').setInputFiles(PNG)
  await expect(page.locator('canvas')).toBeVisible({ timeout: 10_000 })

  // Navigate to TextArt — sem mídia própria, mostra o dropzone vazio
  // (o input de arquivo do FileDropZone é sempre display:none, então a
  // evidência visível é o texto do dropzone)
  await page.getByRole('link', { name: 'TextArt' }).click()
  await expect(page.getByText(/arraste uma imagem ou vídeo/i)).toBeVisible({ timeout: 5_000 })

  // Navigate back to CropLab — mediaStore.file still has the image File
  await page.getByRole('link', { name: 'CropLab' }).click()

  // Canvas should be visible again
  await expect(page.locator('canvas')).toBeVisible({ timeout: 10_000 })
})

test('T095c — navegar entre abas não vaza mídia entre ferramentas incompatíveis', async ({ page }) => {
  // Load video in Frame Extractor
  await page.goto('/frames')
  await page.locator('input[type="file"]').setInputFiles(VIDEO)
  await expect(page.getByRole('button', { name: /capturar frame/i })).toBeVisible({ timeout: 15_000 })

  // Navigate to CropLab — which only accepts images, must show upload zone
  await page.getByRole('link', { name: 'CropLab' }).click()
  await expect(page.getByText(/imagem|clique para selecionar/i)).toBeVisible({ timeout: 5_000 })

  // Canvas should NOT be visible (video is not an accepted type for CropLab)
  await expect(page.locator('canvas')).not.toBeVisible()
})
