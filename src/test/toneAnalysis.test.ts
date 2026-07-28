import { describe, it, expect } from 'vitest'
import { goertzelPower, dominantTone, toneTimeline } from './toneAnalysis'
import { TONE_HZ, TONE_STEP_SECONDS, toneAt } from './cfrFixture'

// T114 — detecção do tom, base da medida de sincronia A/V

const RATE = 8000

function sine(hz: number, seconds: number, amplitude = 0.4): number[] {
  const n = Math.round(seconds * RATE)
  return Array.from({ length: n }, (_, i) => amplitude * Math.sin((2 * Math.PI * hz * i) / RATE))
}

function silence(seconds: number): number[] {
  return new Array(Math.round(seconds * RATE)).fill(0)
}

describe('goertzelPower', () => {
  it('acusa energia na frequência presente e não nas outras', () => {
    const block = sine(440, 0.1)
    const atSignal = goertzelPower(block, RATE, 440)
    for (const hz of TONE_HZ.filter((h) => h !== 440)) {
      expect(goertzelPower(block, RATE, hz), `${hz} Hz`).toBeLessThan(atSignal / 10)
    }
  })

  it('devolve zero para bloco vazio', () => {
    expect(goertzelPower([], RATE, 440)).toBe(0)
  })
})

describe('dominantTone', () => {
  it('identifica cada tom da fixture', () => {
    for (const hz of TONE_HZ) {
      expect(dominantTone(sine(hz, 0.1), RATE, TONE_HZ), `${hz} Hz`).toBe(hz)
    }
  })

  it('resiste a ruído — a re-codificação com perdas suja o sinal', () => {
    const noisy = sine(330, 0.1).map((v, i) => v + 0.05 * Math.sin(i * 12.9898))
    expect(dominantTone(noisy, RATE, TONE_HZ)).toBe(330)
  })

  it('devolve null no silêncio, em vez do candidato mais próximo do ruído', () => {
    expect(dominantTone(silence(0.1), RATE, TONE_HZ)).toBeNull()
  })

  it('devolve null sem candidatos', () => {
    expect(dominantTone(sine(440, 0.1), RATE, [])).toBeNull()
  })
})

describe('toneTimeline', () => {
  it('acompanha a troca de tom ao longo do tempo', () => {
    const samples = [...sine(TONE_HZ[0]!, 0.5), ...sine(TONE_HZ[1]!, 0.5)]
    const timeline = toneTimeline(samples, RATE, TONE_HZ)

    // Longe da transição a leitura precisa ser exata
    for (const w of timeline) {
      const boundaryDistance = Math.abs(w.t - TONE_STEP_SECONDS)
      if (boundaryDistance < 0.06) continue
      expect(w.hz, `janela em ${w.t.toFixed(3)} s`).toBe(toneAt(w.t))
    }
  })

  it('gera janelas cobrindo o áudio inteiro', () => {
    const timeline = toneTimeline(sine(440, 1.0), RATE, TONE_HZ)
    expect(timeline.length).toBeGreaterThan(15)
    expect(timeline[0]!.t).toBeCloseTo(0.05, 2)
    expect(timeline[timeline.length - 1]!.t).toBeGreaterThan(0.9)
  })

  it('não produz janela quando o áudio é menor que a janela pedida', () => {
    expect(toneTimeline(sine(440, 0.05), RATE, TONE_HZ, { windowSeconds: 0.1 })).toEqual([])
  })

  it('marca o buraco de áudio como silêncio', () => {
    const samples = [...sine(440, 0.3), ...silence(0.3), ...sine(440, 0.3)]
    const timeline = toneTimeline(samples, RATE, TONE_HZ)
    const quiet = timeline.filter((w) => w.hz === null)
    expect(quiet.length).toBeGreaterThan(0)
    for (const w of quiet) {
      expect(w.t).toBeGreaterThan(0.25)
      expect(w.t).toBeLessThan(0.65)
    }
  })
})
