// T104 — Fixture determinística CFR (25 fps, 4 s, 320×180) com índice de quadro
//        gravado em blocos binários
// T105 — Mesma fixture com trilha de áudio em degraus de frequência
//
// Estes testes validam a REDE DE SEGURANÇA, não a aplicação: se a fixture não
// for exatamente o que se supõe, todas as asserções de cadência e corte exato
// da FASE 10 medem a coisa errada.

import { test, expect } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'
import { analyzeFixture } from './clipAnalysis'
import {
  checkConstantCadence,
  checkNoJoinFreeze,
  checkNoDuplicateSourceFrames,
  checkAllFramesReadable,
  checkMonotonicIndices,
  checkDeclaredDuration,
} from '../src/test/clipQuality'
import {
  CFR_FPS,
  CFR_FRAMES,
  CFR_WIDTH,
  CFR_HEIGHT,
  CFR_FIXTURE,
  CFR_AUDIO_FIXTURE,
} from '../src/test/cfrFixture'

const FPS = CFR_FPS
const FRAMES = CFR_FRAMES
const DURATION = FRAMES / FPS

test.beforeEach(async ({ page }) => {
  // Decodificar 100 quadros custa ~3 s por teste; com vários workers em
  // paralelo a contenção de CPU passa dos 30 s padrão do Playwright
  test.setTimeout(120_000)
  // O analisador precisa de uma origem http para resolver o módulo interceptado
  await page.goto('/')
})

test('T104 — fixture CFR existe e tem cadência constante de 25 fps', async ({ page }) => {
  const info = await analyzeFixture(page, CFR_FIXTURE)

  expect(info.frameCount).toBe(FRAMES)
  expect(info.width).toBe(CFR_WIDTH)
  expect(info.height).toBe(CFR_HEIGHT)
  expect(checkDeclaredDuration(info.duration, DURATION, FPS)).toBeNull()
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(checkNoJoinFreeze(info.timestamps, FPS)).toBeNull()
})

test('T104 — cada quadro da fixture carrega seu índice legível', async ({ page }) => {
  const info = await analyzeFixture(page, CFR_FIXTURE)

  expect(checkAllFramesReadable(info.indices)).toBeNull()
  expect(checkNoDuplicateSourceFrames(info.indices)).toBeNull()
  expect(checkMonotonicIndices(info.indices)).toBeNull()
  // O ponto central da fixture: o índice lido é a posição do quadro na fonte
  expect(info.indices).toEqual(Array.from({ length: FRAMES }, (_, i) => i))
})

test('T105 — fixture com áudio tem trilha e o mesmo vídeo determinístico', async ({ page }) => {
  const info = await analyzeFixture(page, CFR_AUDIO_FIXTURE)

  expect(info.hasAudio).toBe(true)
  expect(info.frameCount).toBe(FRAMES)
  expect(checkDeclaredDuration(info.duration, DURATION, FPS)).toBeNull()
  expect(checkConstantCadence(info.timestamps)).toBeNull()
  expect(info.indices).toEqual(Array.from({ length: FRAMES }, (_, i) => i))
})

test('T105 — a fixture silenciosa não tem trilha de áudio', async ({ page }) => {
  const info = await analyzeFixture(page, CFR_FIXTURE)
  expect(info.hasAudio).toBe(false)
})

test('T104 — as fixtures foram gravadas em disco pelo global-setup', async () => {
  const dir = path.join(process.cwd(), 'e2e', 'fixtures')
  for (const name of [CFR_FIXTURE, CFR_AUDIO_FIXTURE]) {
    const file = path.join(dir, name)
    expect(fs.existsSync(file), `fixture ausente: ${name}`).toBe(true)
    expect(fs.statSync(file).size, `fixture vazia: ${name}`).toBeGreaterThan(2000)
  }
})
