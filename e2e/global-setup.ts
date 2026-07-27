import { chromium, type FullConfig } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'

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
  const videoBytes = await page.evaluate((): Promise<number[]> => {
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
  })

  fs.writeFileSync(path.join(fixturesDir, 'test.webm'), Buffer.from(videoBytes))

  // WebM fixture COM trilha de áudio — mesma animação + tom de oscilador.
  // Necessária para testar gravação de trechos sem "Sem áudio" marcado.
  const audioVideoBytes = await page.evaluate((): Promise<number[]> => {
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
  })

  fs.writeFileSync(path.join(fixturesDir, 'test-audio.webm'), Buffer.from(audioVideoBytes))

  await browser.close()
}

export default globalSetup
