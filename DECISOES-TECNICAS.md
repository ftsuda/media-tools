# Decisões Técnicas

Registro das decisões tomadas durante o desenvolvimento do app unificado de ferramentas de mídia.
Cada entrada documenta o contexto, as alternativas consideradas e o motivo da escolha.

---

## DT-001 — Localização do projeto Vite no repositório

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
O repositório já continha três arquivos HTML standalone (`frame-extractor.html`,
`image-cropper.html`, `media-textart.html`) e os documentos `.md`. Era necessário
definir onde criar o novo projeto React/Vite.

### Alternativas avaliadas
| Opção | Prós | Contras |
|---|---|---|
| Subdiretório `/app` | Separação limpa; HTMLs legados preservados na raiz | Mudança na raiz do workspace do VSCode |
| **Mesmo diretório (raiz)** | Simples; um único diretório de trabalho | HTMLs legados convivem com arquivos de build |
| Repositório separado | Isolamento total | Requer dois workspaces |

### Decisão
**Mesmo diretório (raiz).** `package.json`, `vite.config.ts`, `src/` etc. ficam na raiz
do repositório. Os arquivos HTML originais permanecem como referência e não interferem
no build do Vite (que usa `index.html` como entry point; os outros `.html` serão ignorados
pelo bundler).

---

## DT-002 — Setup manual em vez de `npm create vite`

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
O diretório-alvo não estava vazio (`create-vite` exibiria prompt interativo de confirmação
em ambiente não-interativo). Além disso, o template padrão do `create-vite` cria boilerplate
(ícones, CSS demo, `App.css`) que seria descartado imediatamente.

### Decisão
**Setup manual.** Todos os arquivos de configuração (`package.json`, `tsconfig*.json`,
`vite.config.ts`, `playwright.config.ts`, `index.html`) foram criados manualmente com
as dependências e opções exatas necessárias para o projeto, sem boilerplate desnecessário.

---

## DT-003 — Configuração do TypeScript com project references

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
O projeto tem dois contextos de execução distintos:
- **Browser** (`src/`): React, DOM, sem Node.js globals
- **Node.js** (`vite.config.ts`, `playwright.config.ts`): sem DOM, com Node.js globals

### Alternativas avaliadas
| Opção | Prós | Contras |
|---|---|---|
| tsconfig único | Simples | Tipos DOM/Node vazam entre contextos |
| **Project references (app + node)** | Isolamento correto de tipos | Mais arquivos de configuração |

### Decisão
**Project references**: `tsconfig.json` (raiz, sem `files`), `tsconfig.app.json`
(src/, lib DOM, `jsx: react-jsx`, `types: [vitest/globals]`) e `tsconfig.node.json`
(configs Vite/Playwright, lib ES2023, sem DOM).

---

## DT-004 — Path alias `@/` apontando para `src/`

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
Com a estrutura de pastas em múltiplos níveis (`src/features/*/components/`),
imports relativos ficam longos e frágeis (`../../../../shared/utils`).

### Decisão
Alias `@/` → `src/` configurado em dois lugares:
- `vite.config.ts`: `resolve.alias` (runtime do Vite)
- `tsconfig.app.json`: `paths` (type-checking do TypeScript)

---

## DT-005 — Vitest integrado no `vite.config.ts`

**Data:** 2026-05-30  
**Status:** Decidida

### Alternativas avaliadas
| Opção | Prós | Contras |
|---|---|---|
| **`vite.config.ts` com seção `test:`** | Arquivo único; Vite compartilha plugins | Tipos misturados se não usar `vitest/config` |
| `vitest.config.ts` separado | Separação clara | Dois arquivos a manter; possível duplicação de plugins |

### Decisão
**Integrado no `vite.config.ts`**, usando `defineConfig` importado de `vitest/config`
(que re-exporta o `defineConfig` do Vite com tipagem da seção `test:`). Isso garante
que os plugins do Vite (React Fast Refresh, etc.) funcionem nos testes sem duplicação.

---

## DT-006 — `globals: true` no Vitest com tipos via tsconfig

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
Com `globals: true` no Vitest, `describe/it/test/expect` ficam disponíveis sem import
explícito. TypeScript precisa reconhecer esses globais.

### Decisão
`"types": ["vitest/globals"]` em `tsconfig.app.json`. O `@testing-library/jest-dom`
é importado em `src/test/setup.ts`, que augmenta o tipo de `expect` com os matchers
(`.toBeInTheDocument()`, `.toBeVisible()`, etc.).

---

## DT-008 — Separação `vite.config.ts` / `vitest.config.ts` por incompatibilidade de versões

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
Vitest 2.1.9 empacota internamente o **Vite 5.4.21**, enquanto o projeto usa **Vite 6.4.2**.
TypeScript enxerga dois tipos de `Plugin<any>` diferentes (Vite 5 vs. Vite 6), causando
erro ao passar `@vitejs/plugin-react` no config quando `defineConfig` vem de `vitest/config`.
A diretiva `/// <reference types="vitest" />` também não resolveu o conflito nesta combinação.

### Solução adotada
**Dois arquivos de configuração**:
- `vite.config.ts` — apenas config de build Vite (plugins, alias), importa `defineConfig` de `vite`
- `vitest.config.ts` — apenas seção `test:`, importa `defineConfig` de `vitest/config`, **sem plugins**

Vitest descobrirá `vite.config.ts` automaticamente e mesclará internamente as duas configs.
Como `vitest.config.ts` não declara plugins, o conflito de tipos não ocorre.

### Alternativa descartada
Upgrade para Vitest 3.x: não realizado para manter o uso das versões estáveis pinadas
no momento do setup e evitar possíveis quebras em outras APIs.

---

## DT-009 — `@types/node` como dependência de desenvolvimento

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
`playwright.config.ts` usa `process.env`; `vite.config.ts` usa `node:url`.
Ambos são contextos Node.js que precisam dos tipos da lib Node. `tsconfig.node.json`
foi atualizado com `"types": ["node"]` para incluí-los apenas nos arquivos de configuração,
sem vazar para o código do browser (`tsconfig.app.json` não inclui `node`).

---

## DT-012 — Mocks de HTMLVideoElement no setup.ts

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
jsdom não implementa reprodução de mídia (`play()` lança `NotSupportedError`) nem as APIs
experimentais `requestVideoFrameCallback` / `cancelVideoFrameCallback`.

### Decisão
Mocks globais em `src/test/setup.ts`:
- `HTMLVideoElement.prototype.play = vi.fn().mockResolvedValue(undefined)`
- `HTMLVideoElement.prototype.pause = vi.fn()`
- `Object.assign(HTMLVideoElement.prototype, { requestVideoFrameCallback: vi.fn(), cancelVideoFrameCallback: vi.fn() })`

`currentTime` é herdado de `HTMLMediaElement.prototype` (não own property). O setter padrão do jsdom
FUNCIONA e preserva o valor. Quando precisamos observar diretamente, usamos
`Object.defineProperty(vid, 'currentTime', { value: N, writable: true, configurable: true })`.

### Bug documentado: seek bar com max=0
O `<input type="range">` com `max={duration=0}` clipa qualquer valor para 0 em jsdom.
Testes que verificam seek via slider devem primeiro disparar `durationchange` para atualizar
`max` para um valor > 0.

---

## DT-013 — RefObject genérico no React 19

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
No React 19, `useRef<T>(null)` retorna `RefObject<T | null>` (não `RefObject<T>`). Hooks
que aceitam `RefObject<HTMLVideoElement>` falham no type check com o tipo retornado por React.

### Decisão
Todos os hooks que recebem ref de vídeo usam `RefObject<HTMLVideoElement | null>`.

---

## DT-010 — `createBrowserRouter` vs `createMemoryRouter` em testes

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
`createBrowserRouter` (data router do React Router v6) usa `fetch` internamente via `undici`
para carregar dados dos loaders. Em jsdom, isso gera erro ao tentar instanciar `new Request()`.

### Decisão
- `App.tsx` (produção) usa `createBrowserRouter` normalmente.
- `App.test.tsx` usa `createMemoryRouter` com as mesmas `routes` importadas de `src/app/routes.tsx`,
  envolvido em `ThemeProvider`. Os testes de comportamento de roteamento ficam em `AppLayout.test.tsx`
  que também usa `createMemoryRouter`.

---

## DT-011 — `mockClear` vs `mockReset` em mocks de URL no Vitest

**Data:** 2026-05-30  
**Status:** Decidida

### Contexto
`URL.createObjectURL` e `URL.revokeObjectURL` são inicializados como `vi.fn()` em `setup.ts`.
Sem `mockClear()` no `beforeEach`, a contagem de chamadas acumula entre testes e faz
`toHaveBeenCalledTimes(1)` falhar em testes posteriores.

### Decisão
- Usar `vi.mocked(URL.createObjectURL).mockClear()` + `mockReturnValue(...)` no `beforeEach`
  dos testes que verificam contagem de chamadas.
- Usar `mockReset()` para funções cujo retorno não importa (ex: `revokeObjectURL`), pois
  isso limpa tanto a contagem quanto a implementação.

---

## DT-014 — `useLayoutEffect` para desenhar imagem no canvas do CropLab

**Data:** 2026-05-31  
**Status:** Decidida

### Contexto

`useCropCanvas` carregava a imagem em um `useEffect([info])`. O callback `img.onload` executava três etapas na mesma função:
1. `setDisplayWidth(dw)` / `setDisplayHeight(dh)` / `setDispRatio(ratio)` — agenda re-render React
2. `canvas.width = dw; canvas.height = dh` — reseta o canvas
3. `ctx.drawImage(img, ...)` — desenha a imagem

O problema: no React 18 com `createRoot` (concurrent mode), ao chamar `setState` a partir de um callback de browser não-React (como `img.onload`), o re-render é agendado imediatamente. No Chrome, quando o container CSS do canvas muda de `width:0;height:0` para `width:Npx;height:Npx` durante esse re-render, o compositor GPU **recria o backing do canvas**, descartando os pixels já desenhados. Resultado: `getImageData` logo após o commit retornava `[0,0,0,0]` mesmo que o `drawImage` tivesse funcionado (confirmado por log imediatamente após a chamada).

O bug era invisível nos testes unitários porque jsdom não tem GPU compositor.

### Diagnóstico

Confirmado via Playwright headless + `console.log` no `onload`:

```
after drawImage px: [255, 170, 0, 255]   ← pixels corretos no momento do draw
getImageData após re-render:  [0, 0, 0, 0]  ← canvas apagado pelo compositor
```

### Solução adotada

Separar **carregamento** de **desenho** em dois efeitos distintos:

```typescript
// useEffect — carrega imagem e computa dimensões; armazena img em ref
useEffect(() => {
  if (!info || info.type !== 'image') { imgRef.current = null; return }
  const img = new Image()
  img.onload = () => {
    imgRef.current = img
    setDisplayWidth(...)
    setDisplayHeight(...)
    setDispRatio(...)
  }
  img.src = info.url
  return () => { imgRef.current = null }
}, [info])

// useLayoutEffect — redesenha no canvas APÓS o commit React, antes do paint
useLayoutEffect(() => {
  const img = imgRef.current
  const canvas = canvasRef.current
  if (!img || !canvas || displayWidth === 0) return
  canvas.width = displayWidth
  canvas.height = displayHeight
  const ctx = canvas.getContext('2d')
  if (ctx) ctx.drawImage(img, 0, 0, displayWidth, displayHeight)
}, [displayWidth, displayHeight])
```

`useLayoutEffect` corre sincronamente **após** o commit do React mas **antes** do paint do browser. Nesse momento o container já tem o tamanho correto e o compositor não recria o backing do canvas, tornando o draw permanente.

### Benefício adicional

O `useLayoutEffect` re-executa sempre que `displayWidth`/`displayHeight` mudam, o que garante que o canvas seja redesenhado mesmo em re-renders futuros (ex: redimensionamento).

---

## DT-007 — Testes E2E: Playwright com `webServer` integrado

**Data:** 2026-05-30  
**Status:** Decidida

### Decisão
`playwright.config.ts` inclui a configuração `webServer` que sobe o servidor Vite dev
(`npm run dev`) automaticamente antes dos testes E2E. Em CI, usa servidor dedicado;
em dev local, reutiliza servidor já em execução (`reuseExistingServer: true`).
Apenas Chromium para Fase 0 (outros browsers adicionados na Fase 9).
