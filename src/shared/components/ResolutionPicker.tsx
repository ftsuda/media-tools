export type ResolutionPreset = 320 | 640 | 1280 | 1920 | 'original'

interface ResolutionPickerProps {
  value: ResolutionPreset
  onChange: (preset: ResolutionPreset) => void
}

const PRESETS: { label: string; value: ResolutionPreset }[] = [
  { label: 'Original', value: 'original' },
  { label: '320 px', value: 320 },
  { label: '640 px', value: 640 },
  { label: '1280 px', value: 1280 },
  { label: '1920 px', value: 1920 },
]

export function ResolutionPicker({ value, onChange }: ResolutionPickerProps) {
  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const raw = e.target.value
    const parsed = raw === 'original' ? 'original' : (Number(raw) as ResolutionPreset)
    onChange(parsed)
  }

  return (
    <label className="d-flex align-items-center gap-2 small">
      <span>Resolução</span>
      <select
        className="form-select form-select-sm"
        aria-label="Resolução de saída"
        value={value}
        onChange={handleChange}
        style={{ width: 120 }}
      >
        {PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  )
}
