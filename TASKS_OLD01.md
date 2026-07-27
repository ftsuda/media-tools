# Planejamento de Tasks — App Unificado de Ferramentas de Mídia

Migração das três ferramentas HTML standalone para um único app **React 19 + TypeScript + Vite**,
seguindo o modelo **TDD** (Vitest + RTL para unit/componente, Playwright para E2E).

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | React 19 + TypeScript + Vite |
| Roteamento | React Router v6 (`/frames`, `/crop`, `/textart`) |
| Estado | Zustand |
| UI / Estilos | Bootstrap 5 (utilitários) + Font Awesome 6 + react-bootstrap (apenas Modal/Accordion/etc.) |
| Canvas | Canvas API pura |
| Testes unit/componente | Vitest + React Testing Library + jsdom |
| Testes E2E | Playwright |
| Persistência | localStorage (preferências simples) + IndexedDB (overlays, segmentos) |

## Estrutura de pastas (alvo)

```
src/
  app/                     # Router, AppLayout, ThemeProvider
  features/
    frame-extractor/       # Extração de frames de vídeo
    crop-lab/              # Recorte e redimensionamento de imagens
    text-art/              # Overlays + gravação de vídeo
  shared/
    components/            # FileDropZone, VideoPlayer, ResolutionPicker, ThemeToggle…
    hooks/                 # useMediaLoader, useFpsDetection…
    stores/                # mediaStore, preferencesStore
    utils/                 # formatTime, resolveMime, getOutputSize, download
    services/              # localStorageService, indexedDBService
e2e/                       # Testes Playwright
```

---

## Convenção de tasks

Cada task segue o ciclo TDD:
1. **Red** — escrever o teste que falha
2. **Green** — implementar o mínimo para passar
3. **Refactor** — limpar sem quebrar

Tasks marcadas com `[canvas]` têm lógica testada via hook (Vitest) e renderização visual via E2E (Playwright).

---

## FASE 0 — Scaffolding e Infraestrutura ✅ concluída em 2026-05-30

> Setup manual (sem `create-vite`) por diretório não vazio. Config Vitest separada em `vitest.config.ts`
> por incompatibilidade de tipos entre Vite 6.4.2 (projeto) e Vite 5.4.21 (empacotado pelo Vitest 2.1.9).
> Detalhes em [DECISOES-TECNICAS_OLD01.md](DECISOES-TECNICAS_OLD01.md) (DT-001 a DT-009).

| ID | Task | TDD / Entregável | Status |
|---|---|---|---|
| T001 | Criar projeto Vite + React 19 + TS (setup manual) | Projeto buildável sem erros | ✅ |
| T002 | Instalar e configurar Vitest + RTL + jsdom; teste smoke passando (`App renders`) | `vitest run` verde | ✅ |
| T003 | Instalar e configurar Playwright; smoke E2E (app carrega e exibe título) | `playwright test` verde | ✅ |
| T004 | Instalar Bootstrap 5, Font Awesome 6, react-bootstrap; importar CSS global | Estilos importados no `main.tsx` | ✅ |
| T005 | Instalar Zustand e React Router v6 | Importações sem erro de tipos | ✅ |
| T006 | Criar estrutura de pastas alvo com barrel files (`index.ts`) e tipos globais | `tsc -b` limpo | ✅ |

---

## FASE 1 — Utilitários Compartilhados ✅ concluída em 2026-05-30

> Bug documentado: `1.001 * 1000` em IEEE-754 retorna `1000.9999...`. Resolvido com
> epsilon de `0.001` no `formatTime` (DT documentado na função via comentário inline).
> `URL.createObjectURL/revokeObjectURL` adicionados ao `src/test/setup.ts` pois jsdom
> não os implementa nativamente.

Tasks de pura lógica — 100% testáveis com Vitest, sem DOM.

| ID | Task | Testes | Status |
|---|---|---|---|
| T007 | `formatTime(seconds): string` — `"MM:SS.mmm"` | 6 casos (0 s, 61.5 s, 3600 s, FP edge) | ✅ |
| T008 | `resolveMime(filename): string` — extensão → MIME | 20 casos (todos os formatos + case-insensitive) | ✅ |
| T009 | `getOutputSize(natural, preset): {w,h}` — original/scale/width/height | 9 casos (arredondamento, proporção, cópia) | ✅ |
| T010 | `downloadBlob(blob, filename): void` — anchor temporário + revogação | 3 casos (URL criada, download, ordem de revogação) | ✅ |
| T011 | `clamp(v, min, max): number` e `lerp(a, b, t): number` — helpers de canvas | 10 casos (limites, floats, interpolação) | ✅ |

---

## FASE 2 — Layout e Tema ✅ concluída em 2026-05-30

> `createBrowserRouter` falha em jsdom (usa `fetch` via undici internamente). Solução: App.test.tsx
> usa `createMemoryRouter` + `ThemeProvider` diretamente. O `App.tsx` de produção continua com
> `createBrowserRouter`. `vi.mocked().mockClear()` necessário no `beforeEach` do `useMediaLoader.test.ts`
> para resetar contagem de chamadas entre testes.

| ID | Task | Testes | Status |
|---|---|---|---|
| T012 | `AppLayout` — header + abas (`/frames`, `/crop`, `/textart`) + `<Outlet>` | 5 casos (links, aba ativa, outlet) | ✅ |
| T013 | `ThemeProvider` + `ThemeToggle` — dark/light via `data-bs-theme`, persiste localStorage | 7 casos (padrão dark, restaura light, toggle, persistência) | ✅ |
| T014 | `FileDropZone` — clique, drag-and-drop, `accept` prop | 8 casos (role, accept, click, change, dragover, dragleave, drop, children) | ✅ |
| T015 | `useMediaLoader` — `File` → `{url, type, name, revoke()}` | 7 casos (null, url, tipo vídeo/imagem, nome, revoke, troca de arquivo) | ✅ |

---

## FASE 3 — Player de Vídeo Compartilhado ✅ concluída em 2026-05-30

> `HTMLVideoElement.prototype.play/pause` mockados no `setup.ts`. `currentTime` herdado de
> `HTMLMediaElement.prototype` (não é own property); o mock via WeakMap no prototype funciona.
> Bug: slider com `max={duration=0}` clipa qualquer valor para 0 em jsdom — solução: setar
> `duration` via `durationchange` antes de testar o seek. `RefObject<T|null>` no React 19.
> Decisões registradas no [DECISOES-TECNICAS_OLD01.md](DECISOES-TECNICAS_OLD01.md).

Usado em Frame Extractor e TextArt. Lógica em hooks testáveis; renderização E2E.

| ID | Task | Testes | Status |
|---|---|---|---|
| T016 | `useVideoPlayer` — play/pause/seek/mute/togglePlay + eventos DOM | 10 casos via harness component | ✅ |
| T017 | `VideoPlayer` — `<video>`, play/pause button, tempo formatado | 4 casos | ✅ |
| T018 | `VideoPlayer` — seek bar interativa | 2 casos (slider + currentTime) | ✅ |
| T019 | `VideoPlayer` — mute toggle | 2 casos | ✅ |
| T020 | `useFrameStep` — ±1/fps com clamp nos limites | 5 casos | ✅ |
| T021 | `VideoPlayer` — botões frame anterior/próximo | 2 casos | ✅ |
| T022 | `useReversePlayback` — setInterval, pause, stop, auto-stop em 0 | 6 casos (fake timers) | ✅ |
| T023 | `VideoPlayer` — botão reverso | 1 caso | ✅ |
| T024 | `useFpsDetection` + `normalizeFps` | 4 casos detecção + 9 normalização | ✅ |
| T025 | `VideoPlayer` — select FPS com opções STANDARD_FPS | 2 casos | ✅ |

---

## FASE 4 — Zustand Stores

Cada store tem seus próprios testes de estado (Vitest direto no store).

| ID | Task | Testes |
|---|---|---|
| T026 | `preferencesStore` — `theme`, `fps`, `outputPreset`; persiste em localStorage | Vitest: set/get, hydrate do storage |
| T027 | `mediaStore` — `file`, `url`, `mediaType ('image'\|'video')`, `dimensions`, `duration`, `clear()` | Vitest: ações e seletores |
| T028 | `frameExtractorStore` — lista de frames `{id, time, dataUrl, source}`, frame selecionado | Vitest: add, select, clear |
| T029 | `cropStore` — `selection {x,y,w,h}`, `outputSize`, `squareMode`, `outScale` | Vitest: ações de seleção |
| T030 | `textArtStore` — lista de overlays, overlay selecionado, lista de segmentos, estado de gravação | Vitest: CRUD de overlays e segmentos |

---

## FASE 5 — Frame Extractor

| ID | Task | Testes |
|---|---|---|
| T031 | `FrameExtractorPage` — monta `FileDropZone` (accept video), carrega no `mediaStore` | RTL: aceita arquivo de vídeo |
| T032 | `FrameExtractorPage` — exibe `VideoPlayer` após carga; `[canvas]` | RTL: player visível |
| T033 | `useCaptureFrame` hook — desenha frame atual do vídeo em canvas off-screen, retorna `dataUrl` | Vitest: canvas `drawImage` chamado |
| T034 | `useManualCapture` — captura frame atual, insere ordenado por tempo no `frameExtractorStore` | Vitest: ordem por `currentTime` |
| T035 | `useAutoExtraction` hook — N frames (3–50) entre `startPct` e `endPct`; seek → `seeked` → captura | Vitest: número de frames, progresso |
| T036 | `ExtractionControls` — campos nº frames, início %, fim %; botão extrair com barra de progresso | RTL: valores e validação |
| T037 | `FrameGrid` component — grade de thumbnails, badge (auto/manual), shimmer durante captura | RTL: items renderizados, estados |
| T038 | `FrameItem` component — exibe thumbnail, tempo, seleção ao clicar | RTL: click → frame selecionado no store |
| T039 | `ResolutionPicker` component — presets 320/640/1280/1920/original | RTL: valor padrão, mudança |
| T040 | `downloadFrame` — canvas off-screen na resolução escolhida → JPEG 0.92 → download | Vitest: `toBlob` chamado com qualidade correta |
| T041 | `FrameExtractorPage` — integração completa: upload → extrair → selecionar → download | RTL end-to-end do fluxo |

---

## FASE 6 — CropLab ✅ concluída em 2026-05-30

| ID | Task | Testes `[canvas]` |
|---|---|---|
| T042 | `CropLabPage` — monta `FileDropZone` (accept image), carrega no `mediaStore` | RTL: aceita arquivo de imagem |
| T043 | `useCropCanvas` hook — renderiza imagem em canvas limitado a 1400×900 mantendo proporção (`dispRatio`) | Vitest: dimensões calculadas |
| T044 | `CropCanvas` component — exibe canvas; overlay escurecido fora da seleção | RTL: elemento canvas presente |
| T045 | `useCropSelection` hook — criar seleção arrastando (mousedown → mousemove → mouseup) | Vitest: rect normalizado |
| T046 | `useResizeHandles` hook — 8 handles; hit-test; cursos dinâmicos; mover seleção | Vitest: índice do handle por posição |
| T047 | `constrainSquareResize` — âncora fixa no canto oposto ao arrastar com Shift | Vitest: w === h após constrain |
| T048 | `ThirdsGrid` — desenha grade de terços sobre a seleção | Vitest: 4 linhas no ctx |
| T049 | `useTouchCrop` hook — touch equivalente ao mouse na seleção e handles | Vitest: tradução de `Touch` para coordenadas |
| T050 | `OutputSizeControls` — campos largura/altura px (mantêm proporção via `outScale`); badge % | RTL: input vinculado ao store |
| T051 | `ScalePresets` component — botões 25/50/75/100% atualizam `OutputSizeControls` | RTL: clique atualiza campos |
| T052 | `VerticalPresets` component — presets 9:16, 4:5, 1:1, 16:9; aplica proporção na seleção | RTL: ratio correto após clique |
| T053 | `saveCrop` — canvas off-screen nas dimensões de saída → `toBlob` → download | Vitest: qualidade 0.93; GIF→PNG |
| T054 | `CropLabPage` — integração: upload → selecionar → ajustar saída → baixar | RTL end-to-end |

---

## FASE 7 — TextArt ✅ concluída em 2026-05-30

### 7a — Renderização e mídia

| ID | Task | Testes |
|---|---|---|
| T055 | `TextArtPage` — upload imagem **ou** vídeo (`FileDropZone` com `accept="image/*,video/*"`) | RTL: tipos aceitos |
| T056 | `useCanvasRenderer` hook — loop RAF: `clearRect` + desenha mídia + desenha overlays + guias | Vitest: ordem de chamadas no ctx mock |
| T057 | `TextArtCanvas` component — canvas no tamanho nativo da mídia; thumbnail de prévia em tempo real | RTL: canvas montado |

### 7b — Overlays

| ID | Task | Testes |
|---|---|---|
| T058 | `useOverlayManager` hook — CRUD (add, update, remove, select, reorder) de overlays | Vitest: operações no `textArtStore` |
| T059 | `TextOverlayForm` — fonte (grupos), negrito/itálico, alinhamento, tamanho, cor de texto | RTL: formulário controlado |
| T060 | `TextOverlayForm` — contorno (cor + espessura) e sombra (cor / blur / offset) | RTL: valores aplicados |
| T061 | `TextOverlayForm` — opacidade (0–100%) `[novo]` | RTL: slider atualiza store |
| T062 | `EmojiPicker` component — 6 categorias; clique seleciona emoji | RTL: categorias e seleção |
| T063 | `ImageOverlayForm` — opacidade, escala, rotação | RTL: campos vinculados |
| T064 | `useCanvasInteraction` hook — arrastar overlay; duplo-clique cria texto; setas para ajuste fino | Vitest: delta pos, tipo de evento |
| T065 | `useOverlayHandles` hook — handle de redimensionamento + handle de rotação (snap 15° + Shift) | Vitest: ângulos normalizados |
| T066 | `useSnapGuides` hook — guias centro/bordas do canvas + alinhamento entre objetos | Vitest: guias geradas por posição |
| T067 | `OverlayList` component — lista lateral; seleção; remover; reordenar (drag) | RTL: lista reativa ao store |

### 7c — Animações de texto `[novo]`

| ID | Task | Testes |
|---|---|---|
| T068 | `useTextAnimation` hook — tipo (aparecer / desaparecer / piscante), `timeStart`, `timeEnd` por overlay | Vitest: opacidade calculada em `t` |
| T069 | `AnimationEditor` component — configurar tipo, instantes de início/fim da animação | RTL: campos habilitados só para overlays de texto/emoji |

### 7d — Gravação e segmentos

| ID | Task | Testes |
|---|---|---|
| T070 | `useSegments` hook — CRUD de segmentos `{start, end}`; validação (end > start) | Vitest: lista atualizada; erro em segmento inválido |
| T071 | `SegmentEditor` component — adicionar, editar, remover; marcar início/fim na posição atual | RTL: botões de marcação |
| T072 | `SeekBarWithSegments` component — barra colorida mostrando os segmentos | RTL: elementos com cor |
| T073 | `useSegmentPlayback` hook — reproduz só os segmentos, pulando nos limites | Vitest: próximo `currentTime` após fim do segmento |
| T074 | `useMediaRecorder` hook — `captureStream` do canvas off-screen + áudio do vídeo; bitrate; fallback MP4→WebM | Vitest: `MediaRecorder` instanciado com params corretos |
| T075 | `RecordingControls` component — slider bitrate (2–25 Mbps), toggle sem áudio, iniciar/parar | RTL: estado de gravação reflete no store |

### 7e — Gravação com fundo blurred `[novo]`

| ID | Task | Testes |
|---|---|---|
| T076 | `useBlurredBackground` hook — composita vídeo horizontal centralizado em canvas 9:16; fundo é frame do vídeo com `filter: blur` via canvas | Vitest: dimensões de saída 9:16; `drawImage` chamado 2× |
| T077 | `BlurredBackgroundControls` — toggle ativar modo; escolha do frame de referência | RTL: toggle habilita campo de frame |

### 7f — Exportação e integração

| ID | Task | Testes |
|---|---|---|
| T078 | `getOutputSize` para TextArt — original / 75 / 50 / 25% / 1080p / 720p / 480p (por altura) | Vitest: alturas calculadas |
| T079 | `saveFrame` — desselecionavar overlays, exportar PNG ou JPG do canvas | Vitest: overlays sem handle ao exportar |
| T080 | `TextArtPage` — integração completa: upload → overlay → segmento → gravar / exportar frame | RTL end-to-end |

---

## FASE 8 — Persistência ✅ concluída em 2026-05-30

| ID | Task | Testes |
|---|---|---|
| T081 | `localStorageService` — `get<T>`, `set`, `remove` tipados + validação de schema (Zod) | Vitest: tipos corretos; schema inválido lança |
| T082 | `indexedDBService` — `open`, `get`, `put`, `delete`, `getAll` como Promises | Vitest com `fake-indexeddb` |
| T083 | Middleware Zustand para `preferencesStore` — hydrate do localStorage no init | Vitest: estado restaurado |
| T084 | Auto-save de overlays no `textArtStore` → IndexedDB (debounce 1 s) | Vitest: `put` chamado após mudança |
| T085 | Auto-save de segmentos no `textArtStore` → IndexedDB | Vitest: `put` chamado após mudança |
| T086 | Restore de overlays e segmentos ao montar `TextArtPage` | Vitest: store populado na montagem |

---

## FASE 9 — Testes E2E (Playwright) ✅ concluída em 2026-05-31

| ID | Task | Cenário |
|---|---|---|
| T087 | Setup Playwright: `baseURL`, fixtures de arquivos de teste (vídeo MP4 curto, PNG de teste) | `playwright test` verde no CI | ✅ |
| T088 | E2E — Frame Extractor: upload vídeo → capturar frame manual → download JPEG | Download recebido | ✅ |
| T089 | E2E — Frame Extractor: extração automática (3 frames) → grid com 3 itens | Grid com 3 itens | ✅ |
| T090 | E2E — CropLab: upload imagem → arrastar seleção → baixar crop | Arquivo gerado | ✅ |
| T091 | E2E — CropLab: preset vertical 9:16 → crop aplicado na proporção correta | Altura > Largura | ✅ |
| T092 | E2E — TextArt: upload imagem → salvar frame PNG | Download PNG | ✅ |
| T093 | E2E — TextArt: upload vídeo → iniciar gravação → parar → download | Arquivo WebM/MP4 | ✅ |
| T094 | E2E — Tema: toggle dark/light persiste ao recarregar | `data-bs-theme` correto | ✅ |
| T095 | E2E — Navegação: trocar entre abas preserva estado da aba anterior (mídia carregada) | Mídia presente após navegar de volta | ✅ |

---

## Resumo de contagem

| Fase | Tasks |
|---|---|
| 0 — Scaffolding | T001–T006 (6) |
| 1 — Utilitários | T007–T011 (5) |
| 2 — Layout e Tema | T012–T015 (4) |
| 3 — Video Player | T016–T025 (10) |
| 4 — Zustand Stores | T026–T030 (5) |
| 5 — Frame Extractor | T031–T041 (11) |
| 6 — CropLab | T042–T054 (13) |
| 7 — TextArt | T055–T080 (26) |
| 8 — Persistência | T081–T086 (6) |
| 9 — E2E | T087–T095 (9) |
| **Total** | **95 tasks** |

---

## Ordem de desenvolvimento sugerida

```
FASE 0 → FASE 1 → FASE 2 → FASE 3 → FASE 4
  → FASE 5 (Frame Extractor, menos complexa)
  → FASE 6 (CropLab)
  → FASE 7 (TextArt — 7a → 7b → 7c → 7d → 7e → 7f)
  → FASE 8 (Persistência)
  → FASE 9 (E2E — pode ser intercalado com cada feature)
```

As Fases 5, 6 e 7 são independentes entre si após as Fases 0–4 estarem prontas,
podendo ser desenvolvidas em paralelo por pessoas diferentes.
