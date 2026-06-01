export async function saveFrame(
  canvasRef: { current: HTMLCanvasElement | null },
  filename: string,
  format: 'png' | 'jpeg' = 'png',
): Promise<void> {
  const canvas = canvasRef.current
  if (!canvas) return

  const mime = format === 'png' ? 'image/png' : 'image/jpeg'
  const ext = format === 'png' ? 'png' : 'jpg'
  const baseName = filename.replace(/\.[^.]+$/, '')

  await new Promise<void>((resolve) => {
    canvas.toBlob(
      async (blob) => {
        if (blob) {
          const { downloadBlob } = await import('../../../shared/utils/download')
          downloadBlob(blob, `${baseName}.${ext}`)
        }
        resolve()
      },
      mime,
      format === 'jpeg' ? 0.92 : undefined,
    )
  })
}
