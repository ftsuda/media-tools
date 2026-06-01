// Nota: 1.001 * 1000 em IEEE-754 retorna 1000.9999..., não 1001.
// O epsilon de 0.001 (= 1 µs) corrige essa imprecisão sem afetar a semântica
// de truncamento (ex: 1.9999s continua exibindo 999 ms, não 000).
export function formatTime(seconds: number): string {
  const totalMs = Math.trunc(seconds * 1000 + 0.001)
  const ms = totalMs % 1000
  const totalSecs = Math.floor(totalMs / 1000)
  const secs = totalSecs % 60
  const mins = Math.floor(totalSecs / 60)
  return (
    String(mins).padStart(2, '0') +
    ':' +
    String(secs).padStart(2, '0') +
    '.' +
    String(ms).padStart(3, '0')
  )
}

// Aceita "MM:SS.mmm", "MM:SS", "SS.mmm" ou "SS".
// Retorna null se o formato não for reconhecido.
export function parseTime(s: string): number | null {
  const trimmed = s.trim()
  const colonIdx = trimmed.indexOf(':')
  let mins = 0
  let rest = trimmed
  if (colonIdx !== -1) {
    const mStr = trimmed.slice(0, colonIdx)
    mins = parseInt(mStr, 10)
    if (isNaN(mins) || mins < 0) return null
    rest = trimmed.slice(colonIdx + 1)
  }
  const dotIdx = rest.indexOf('.')
  let secs: number
  let ms = 0
  if (dotIdx !== -1) {
    secs = parseInt(rest.slice(0, dotIdx), 10)
    const msStr = rest.slice(dotIdx + 1).padEnd(3, '0').slice(0, 3)
    ms = parseInt(msStr, 10)
    if (isNaN(ms)) return null
  } else {
    secs = parseInt(rest, 10)
  }
  if (isNaN(secs) || secs < 0) return null
  return mins * 60 + secs + ms / 1000
}
