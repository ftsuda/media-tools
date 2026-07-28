import { chromium, type FullConfig, type Page } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'
import { encodeFrameIndex, blockRects, frameBackground } from '../src/test/frameIndex'
import {
  CFR_FPS,
  CFR_WIDTH,
  CFR_HEIGHT,
  CFR_FRAMES,
  CFR_FIXTURE,
  CFR_AUDIO_FIXTURE,
  CFR_LONG_AUDIO_FIXTURE,
  CFR_LONG_AUDIO_SECONDS,
  CFR_FRACTIONAL_FIXTURE,
  CFR_FRACTIONAL_FPS,
  TONE_HZ,
  TONE_STEP_SECONDS,
  TONE_SAMPLE_RATE,
} from '../src/test/cfrFixture'

/**
 * Fixture determinística (T104/T105): 25 fps constantes, 4 s, 320×180.
 * Cada quadro carrega seu índice em blocos binários preto/branco — ver
 * `src/test/frameIndex.ts` e DT-022. Sem ela não é possível afirmar
 * "o trecho começou exatamente no quadro 50" nem "a cadência é constante".
 * Os números vivem em `src/test/cfrFixture.ts`, de onde os testes também os
 * leem: gerador e verificador não podem divergir.
 */

/**
 * Página com o `mediabunny` disponível como módulo. O bundle é servido por
 * `page.route`, o que mantém a geração de fixtures independente do Vite —
 * o `webServer` do Playwright já subiu neste ponto, mas depender dele
 * acoplaria o setup ao build da aplicação.
 *
 * A origem precisa ser `localhost`: WebCodecs só existe em contexto seguro, e
 * um host inventado (ainda que interceptado por `route`) não conta como tal —
 * `VideoEncoder` fica indefinido. A porta é fictícia; nada escuta nela, pois
 * toda requisição é atendida pela interceptação.
 */
const ENCODER_ORIGIN = 'http://localhost:45123/'
async function openEncoderPage(page: Page): Promise<void> {
  const bundle = fs.readFileSync(
    path.join(process.cwd(), 'node_modules', 'mediabunny', 'dist', 'bundles', 'mediabunny.min.mjs'),
    'utf8',
  )
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/mediabunny.mjs') {
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: bundle })
    }
    return route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><html><body></body></html>',
    })
  })
  await page.goto(ENCODER_ORIGIN)
}

/** Especificação de cada quadro, calculada no Node e desenhada no navegador. */
function cfrFrameSpecs() {
  return Array.from({ length: CFR_FRAMES }, (_, i) => ({
    bits: encodeFrameIndex(i),
    background: frameBackground(i),
  }))
}

/** Abaixo disto não é um WebM: é um arquivo que não chegou a ser gravado. */
const MIN_FIXTURE_BYTES = 1024

/**
 * Grava uma fixture pelo `MediaRecorder`, recusando resultado vazio.
 *
 * O gravador é a única parte deste setup que depende de tempo real: um pico de
 * CPU na hora errada devolve zero chunk. Até aqui isso virava um arquivo de
 * 0 byte escrito em silêncio, e todo teste que o usasse falhava depois com
 * "Input has an unsupported or unrecognizable format" — sem nenhuma pista de
 * que o problema estava na geração, e não no código sob teste.
 */
async function recordFixture(name: string, attempt: () => Promise<number[]>): Promise<Buffer> {
  let size = 0
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const bytes = await attempt()
    if (bytes.length >= MIN_FIXTURE_BYTES) return Buffer.from(bytes)
    size = bytes.length
    console.warn(
      `[global-setup] fixture ${name} saiu com ${size} bytes; regravando (${tentativa}/3)`,
    )
  }
  throw new Error(
    `Não foi possível gravar a fixture ${name}: o MediaRecorder devolveu ${size} bytes em 3 tentativas.`,
  )
}

async function globalSetup(_config: FullConfig) {
  const fixturesDir = path.join(process.cwd(), 'e2e', 'fixtures')
  fs.mkdirSync(fixturesDir, { recursive: true })

  // Autoplay liberado: a fixture com áudio usa AudioContext sem gesto do usuário
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.setContent('<html><body></body></html>')

  // PNG fixture — 100×100 blue square with red center
  const pngBase64 = await page.evaluate((): string => {
    const canvas = document.createElement('canvas')
    canvas.width = 100
    canvas.height = 100
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#4488ff'
    ctx.fillRect(0, 0, 100, 100)
    ctx.fillStyle = '#ff4444'
    ctx.fillRect(20, 20, 60, 60)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  fs.writeFileSync(path.join(fixturesDir, 'test.png'), Buffer.from(pngBase64, 'base64'))

  // WebM fixture — ~2 s of canvas animation via MediaRecorder
  const videoBuffer = await recordFixture('test.webm', () => page.evaluate((): Promise<number[]> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas')
      canvas.width = 100
      canvas.height = 100
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#336699'
      ctx.fillRect(0, 0, 100, 100)

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm'

      const stream = canvas.captureStream(10)
      const recorder = new MediaRecorder(stream, { mimeType })
      const chunks: Blob[] = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      recorder.onstop = async () => {
        try {
          const blob = new Blob(chunks, { type: 'video/webm' })
          const ab = await blob.arrayBuffer()
          const arr = new Uint8Array(ab)
          const result: number[] = []
          for (let i = 0; i < arr.length; i++) result.push(arr[i])
          resolve(result)
        } catch (err) {
          reject(err)
        }
      }

      recorder.onerror = () => reject(new Error('MediaRecorder error'))

      let frame = 0
      const interval = setInterval(() => {
        frame++
        ctx.fillStyle = frame % 2 === 0 ? '#336699' : '#993366'
        ctx.fillRect(0, 0, 100, 100)
        ctx.fillStyle = '#ffffff'
        ctx.font = '14px sans-serif'
        ctx.fillText(String(frame), 40, 55)
      }, 100)

      recorder.start(100)

      setTimeout(() => {
        clearInterval(interval)
        recorder.stop()
      }, 2000)
    })
  }))

  fs.writeFileSync(path.join(fixturesDir, 'test.webm'), videoBuffer)

  // WebM fixture COM trilha de áudio — mesma animação + tom de oscilador.
  // Necessária para testar gravação de trechos sem "Sem áudio" marcado.
  const audioVideoBuffer = await recordFixture('test-audio.webm', () => page.evaluate((): Promise<number[]> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas')
      canvas.width = 100
      canvas.height = 100
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#336699'
      ctx.fillRect(0, 0, 100, 100)

      const ac = new AudioContext()
      const osc = ac.createOscillator()
      osc.frequency.value = 440
      const gain = ac.createGain()
      gain.gain.value = 0.1
      const dest = ac.createMediaStreamDestination()
      osc.connect(gain)
      gain.connect(dest)
      osc.start()

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm'

      const stream = canvas.captureStream(10)
      for (const track of dest.stream.getAudioTracks()) stream.addTrack(track)
      const recorder = new MediaRecorder(stream, { mimeType })
      const chunks: Blob[] = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      recorder.onstop = async () => {
        try {
          osc.stop()
          await ac.close()
          const blob = new Blob(chunks, { type: 'video/webm' })
          const ab = await blob.arrayBuffer()
          resolve(Array.from(new Uint8Array(ab)))
        } catch (err) {
          reject(err)
        }
      }

      recorder.onerror = () => reject(new Error('MediaRecorder error (audio fixture)'))

      let frame = 0
      const interval = setInterval(() => {
        frame++
        ctx.fillStyle = frame % 2 === 0 ? '#336699' : '#993366'
        ctx.fillRect(0, 0, 100, 100)
        ctx.fillStyle = '#ffffff'
        ctx.font = '14px sans-serif'
        ctx.fillText(String(frame), 40, 55)
      }, 100)

      ac.resume().then(() => {
        recorder.start(100)
        setTimeout(() => {
          clearInterval(interval)
          recorder.stop()
        }, 2000)
      })
    })
  }))

  fs.writeFileSync(path.join(fixturesDir, 'test-audio.webm'), audioVideoBuffer)

  // ---------------------------------------------------------------------
  // T104/T105 — fixtures CFR com índice de quadro em blocos binários
  // ---------------------------------------------------------------------

  const encoderPage = await context.newPage()
  await openEncoderPage(encoderPage)

  const cfrArgs = {
    specs: cfrFrameSpecs(),
    rects: blockRects(CFR_WIDTH, CFR_HEIGHT),
    fps: CFR_FPS,
    width: CFR_WIDTH,
    height: CFR_HEIGHT,
    toneHz: [...TONE_HZ],
    toneStep: TONE_STEP_SECONDS,
    sampleRate: TONE_SAMPLE_RATE,
    longAudioSeconds: CFR_LONG_AUDIO_SECONDS,
    fractionalFps: CFR_FRACTIONAL_FPS,
  }

  const cfrBase64 = await encoderPage.evaluate(async (args) => {
    const MB = await import(/* @vite-ignore */ '/mediabunny.mjs')

    /**
     * `audioSeconds` maior que a duração do vídeo produz a fixture em que a
     * trilha de áudio termina depois da imagem — a condição que fazia a
     * exportação escrever quadros pretos no fim.
     */
    async function build(
      withAudio: boolean,
      audioSeconds?: number,
      fpsOverride?: number,
    ): Promise<string> {
      const fps = fpsOverride ?? args.fps
      const canvas = document.createElement('canvas')
      canvas.width = args.width
      canvas.height = args.height
      const ctx = canvas.getContext('2d')!
      // Sem suavização: os blocos precisam sair com bordas duras
      ctx.imageSmoothingEnabled = false

      const target = new MB.BufferTarget()
      const output = new MB.Output({ format: new MB.WebMOutputFormat(), target })

      const videoSource = new MB.CanvasSource(canvas, { codec: 'vp9', bitrate: 4_000_000 })
      output.addVideoTrack(videoSource, { frameRate: fps })

      let audioSource: { add: (b: AudioBuffer) => Promise<void> } | null = null
      if (withAudio) {
        audioSource = new MB.AudioBufferSource({
          codec: 'opus',
          bitrate: 128_000,
          numberOfChannels: 1,
          sampleRate: args.sampleRate,
        })
        output.addAudioTrack(audioSource)
      }

      await output.start()

      for (let i = 0; i < args.specs.length; i++) {
        const spec = args.specs[i]!
        ctx.fillStyle = spec.background
        ctx.fillRect(0, 0, args.width, args.height)
        for (let b = 0; b < spec.bits.length; b++) {
          const rect = args.rects[b]!
          ctx.fillStyle = spec.bits[b] ? '#ffffff' : '#000000'
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
        }
        await videoSource.add(i / fps, 1 / fps)
      }

      if (audioSource) {
        // Um AudioBuffer por degrau de frequência; os timestamps se acumulam
        const samplesPerStep = Math.round(args.toneStep * args.sampleRate)
        const seconds = audioSeconds ?? args.specs.length / fps
        const steps = Math.round(seconds / args.toneStep)
        for (let s = 0; s < steps; s++) {
          const hz = args.toneHz[s % args.toneHz.length]!
          const buffer = new AudioBuffer({
            length: samplesPerStep,
            sampleRate: args.sampleRate,
            numberOfChannels: 1,
          })
          const channel = buffer.getChannelData(0)
          for (let n = 0; n < samplesPerStep; n++) {
            channel[n] = 0.4 * Math.sin((2 * Math.PI * hz * n) / args.sampleRate)
          }
          await audioSource.add(buffer)
        }
      }

      await output.finalize()

      const bytes = new Uint8Array(target.buffer!)
      let binary = ''
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      }
      return btoa(binary)
    }

    return {
      silent: await build(false),
      withAudio: await build(true),
      longAudio: await build(true, args.longAudioSeconds),
      fractional: await build(false, undefined, args.fractionalFps),
    }
  }, cfrArgs)

  fs.writeFileSync(path.join(fixturesDir, CFR_FIXTURE), Buffer.from(cfrBase64.silent, 'base64'))
  fs.writeFileSync(
    path.join(fixturesDir, CFR_AUDIO_FIXTURE),
    Buffer.from(cfrBase64.withAudio, 'base64'),
  )
  fs.writeFileSync(
    path.join(fixturesDir, CFR_LONG_AUDIO_FIXTURE),
    Buffer.from(cfrBase64.longAudio, 'base64'),
  )
  fs.writeFileSync(
    path.join(fixturesDir, CFR_FRACTIONAL_FIXTURE),
    Buffer.from(cfrBase64.fractional, 'base64'),
  )

  await browser.close()
}

export default globalSetup
