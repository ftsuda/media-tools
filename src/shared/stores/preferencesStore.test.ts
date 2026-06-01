import { createPreferencesStore, PREFERENCES_STORAGE_KEY, usePreferencesStore, PreferencesSchema } from './preferencesStore'

describe('preferencesStore — estado inicial', () => {
  beforeEach(() => {
    localStorage.clear()
    usePreferencesStore.setState({ theme: 'dark', fps: 30, outputPreset: 'original' })
  })

  it('tema padrão é dark', () => {
    expect(usePreferencesStore.getState().theme).toBe('dark')
  })

  it('fps padrão é 30', () => {
    expect(usePreferencesStore.getState().fps).toBe(30)
  })

  it('outputPreset padrão é original', () => {
    expect(usePreferencesStore.getState().outputPreset).toBe('original')
  })
})

describe('preferencesStore — ações', () => {
  beforeEach(() => {
    localStorage.clear()
    usePreferencesStore.setState({ theme: 'dark', fps: 30, outputPreset: 'original' })
  })

  it('setTheme atualiza o tema', () => {
    usePreferencesStore.getState().setTheme('light')
    expect(usePreferencesStore.getState().theme).toBe('light')
  })

  it('setFps atualiza o fps', () => {
    usePreferencesStore.getState().setFps(24)
    expect(usePreferencesStore.getState().fps).toBe(24)
  })

  it('setOutputPreset atualiza o preset de saída', () => {
    usePreferencesStore.getState().setOutputPreset('1080p')
    expect(usePreferencesStore.getState().outputPreset).toBe('1080p')
  })
})

describe('preferencesStore — persistência localStorage', () => {
  beforeEach(() => localStorage.clear())

  it('persiste o tema no localStorage após setTheme', () => {
    usePreferencesStore.getState().setTheme('light')
    const stored = localStorage.getItem(PREFERENCES_STORAGE_KEY)
    expect(stored).not.toBeNull()
    const parsed = JSON.parse(stored!)
    expect(parsed.state.theme).toBe('light')
  })

  it('hidrata o estado a partir do localStorage (factory)', () => {
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { theme: 'light', fps: 24, outputPreset: '720p' }, version: 0 }),
    )
    const store = createPreferencesStore()
    expect(store.getState().theme).toBe('light')
    expect(store.getState().fps).toBe(24)
    expect(store.getState().outputPreset).toBe('720p')
  })

  it('usa defaults quando dados do localStorage não passam no schema Zod', () => {
    // theme inválido + fps negativo
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { theme: 'purple', fps: -1, outputPreset: '' }, version: 0 }),
    )
    const store = createPreferencesStore()
    // merge retorna defaults quando safeParse falha
    expect(store.getState().theme).toBe('dark')
    expect(store.getState().fps).toBe(30)
  })
})

describe('PreferencesSchema', () => {
  it('valida objeto correto', () => {
    expect(() => PreferencesSchema.parse({ theme: 'dark', fps: 30, outputPreset: 'original' })).not.toThrow()
  })

  it('rejeita tema inválido', () => {
    expect(() => PreferencesSchema.parse({ theme: 'purple', fps: 30, outputPreset: 'original' })).toThrow()
  })

  it('rejeita fps negativo', () => {
    expect(() => PreferencesSchema.parse({ theme: 'dark', fps: -1, outputPreset: 'original' })).toThrow()
  })
})
