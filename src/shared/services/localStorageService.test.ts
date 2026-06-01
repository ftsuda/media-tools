import { z } from 'zod'
import { localStorageService } from './localStorageService'

// T081 — localStorageService: get<T>/set/remove tipados + validação de schema (Zod)

const ThemeSchema = z.enum(['dark', 'light'])
const UserSchema = z.object({ name: z.string(), age: z.number() })

beforeEach(() => {
  localStorage.clear()
})

describe('localStorageService.set / get', () => {
  it('set salva valor e get retorna com schema correto', () => {
    localStorageService.set('theme', 'dark')
    const result = localStorageService.get('theme', ThemeSchema)
    expect(result).toBe('dark')
  })

  it('get retorna null quando chave não existe', () => {
    const result = localStorageService.get('missing', ThemeSchema)
    expect(result).toBeNull()
  })

  it('get retorna null quando JSON inválido no storage', () => {
    localStorage.setItem('bad', 'not-json{{{')
    const result = localStorageService.get('bad', ThemeSchema)
    expect(result).toBeNull()
  })

  it('get lança erro quando schema não valida', () => {
    localStorageService.set('theme', 'invalid-value')
    expect(() => localStorageService.get('theme', ThemeSchema)).toThrow()
  })

  it('get retorna objeto tipado com UserSchema', () => {
    localStorageService.set('user', { name: 'Ana', age: 30 })
    const result = localStorageService.get('user', UserSchema)
    expect(result).toEqual({ name: 'Ana', age: 30 })
  })

  it('lança quando schema do objeto falha (campo errado)', () => {
    localStorageService.set('user', { name: 'Ana', age: 'not-a-number' })
    expect(() => localStorageService.get('user', UserSchema)).toThrow()
  })
})

describe('localStorageService.remove', () => {
  it('remove apaga a chave do storage', () => {
    localStorageService.set('theme', 'dark')
    localStorageService.remove('theme')
    expect(localStorage.getItem('theme')).toBeNull()
  })
})
