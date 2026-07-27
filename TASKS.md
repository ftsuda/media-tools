# Planejamento de Tasks — Exportação de Trechos e Player Unificado

Segundo ciclo de trabalho do app **React 19 + TypeScript + Vite**. O primeiro ciclo
(migração das três ferramentas HTML para o app unificado, T001–T095) está arquivado em
[TASKS_OLD01.md](TASKS_OLD01.md); as decisões daquele ciclo, em
[DECISOES-TECNICAS_OLD01.md](DECISOES-TECNICAS_OLD01.md).

Este ciclo tem dois objetivos:

1. **Eliminar os engasgos e travamentos** do vídeo gerado ao salvar trechos, tanto no
   Frame Extractor quanto no TextArt — trocando a gravação em tempo real por
   exportação offline com WebCodecs.
2. **Unificar o player de vídeo**, seus controles de tela e a integração com o teclado
   em um único componente reutilizável pelas duas ferramentas.

## Convenção de tasks

Mantida do ciclo anterior. Cada task segue o ciclo TDD:

1. **Red** — escrever o teste que falha
2. **Green** — implementar o mínimo para passar
3. **Refactor** — limpar sem quebrar

Tasks marcadas com `[canvas]` têm lógica testada via hook (Vitest) e resultado visual
via E2E (Playwright). Tasks marcadas com `[e2e]` só podem ser verificadas em navegador
real — WebCodecs e `requestVideoFrameCallback` não existem no jsdom.

## Escopo definido

| Item | Decisão |
|---|---|
| Estratégia de exportação | Offline (WebCodecs via `mediabunny`) como **caminho único**. Os dois hooks de `MediaRecorder` são apagados — sem fallback, sem contornos |
| Navegadores-alvo | Chrome / Edge apenas |
| Alcance do player unificado | Frame Extractor + TextArt (CropLab fica fora) |
| Dependências novas | **Nenhuma** — `mediabunny@^1.50.8` já está no `package.json` e WebCodecs é API nativa |

---

## Inventário de defeitos

Levantamento que originou este plano. Cada task de correção referencia o `D` que resolve.

| ID | Defeito | Efeito percebido | Origem |
|---|---|---|---|
| D01 | `mr.pause()` / `mr.resume()` na emenda entre segmentos cria buraco de timestamp | Quadro congelado exatamente no ponto de corte | [useClipRecorder.ts:250](src/features/frame-extractor/hooks/useClipRecorder.ts#L250), [useMediaRecorder.ts:226](src/features/text-art/hooks/useMediaRecorder.ts#L226) |
| D02 | Fim do segmento detectado por `timeupdate` (~250 ms no Chrome) | Corte sai até 250 ms depois do marcado; sobra de conteúdo | [useClipRecorder.ts:238](src/features/frame-extractor/hooks/useClipRecorder.ts#L238), [useMediaRecorder.ts:214](src/features/text-art/hooks/useMediaRecorder.ts#L214) |
| D03 | `captureStream(30)` fixo, ignorando o fps real da fonte (24 / 25 / 29,97 / 50 / 60) | Cadência irregular, quadros duplicados e descartados | [useClipRecorder.ts:103](src/features/frame-extractor/hooks/useClipRecorder.ts#L103), [useMediaRecorder.ts:81](src/features/text-art/hooks/useMediaRecorder.ts#L81) |
| D04 | Loop de desenho em `requestAnimationFrame`, desacoplado dos quadros decodificados | Jitter de tempo entre quadros gravados | [useClipRecorder.ts:105](src/features/frame-extractor/hooks/useClipRecorder.ts#L105), [useCanvasRenderer.ts:241](src/features/text-art/hooks/useCanvasRenderer.ts#L241) |
| D05 | Jank da main thread entra no arquivo: re-render a cada `timeupdate`, `blur(24px)` por quadro | Engasgo aleatório proporcional à carga da máquina | [ClipSection.tsx:51](src/features/frame-extractor/components/ClipSection.tsx#L51), [TextArtPage.tsx:69](src/features/text-art/components/TextArtPage.tsx#L69), [useCanvasRenderer.ts:135](src/features/text-art/hooks/useCanvasRenderer.ts#L135) |
| D06 | Aba em segundo plano suspende o `rAF`; o áudio continua | Trecho congelado com áudio correndo | mesmo loop de D04 |
| D07 | MKV/WebM do `MediaRecorder` sai sem duração e sem índice de cues | Player não sabe a duração; busca trava ou volta ao mesmo keyframe | contornado em [e2e/recordingAnalysis.ts:35](e2e/recordingAnalysis.ts#L35) |
| D08 | Atalhos ← → e botão de reverso permanecem ativos durante a gravação | Uma seta pausa o vídeo e congela o arquivo em produção | [useKeyboardFrameStep.ts:38](src/shared/hooks/useKeyboardFrameStep.ts#L38), [useReversePlayback.ts:29](src/shared/hooks/useReversePlayback.ts#L29) |
| D09 | Sem listener de `ended`: se o fim do último segmento ≥ duração, o `timeupdate` nunca ultrapassa | Frame Extractor não para sozinho; usuário precisa clicar em "Parar" | [useClipRecorder.ts:243](src/features/frame-extractor/hooks/useClipRecorder.ts#L243) |
| D10 | Segmentos não são ordenados, validados quanto a sobreposição, nem limitados à duração | Saltos para trás entre segmentos; conteúdo duplicado | [frameExtractorStore.ts `addSegment`](src/features/frame-extractor/store/frameExtractorStore.ts), `textArtStore` equivalente |
| D11 | No Frame Extractor o vídeo vem do canvas e o áudio de `video.captureStream()`; no TextArt o áudio passa por `createMediaElementSource` | Dessincronia A/V que se acumula a cada emenda | [useClipRecorder.ts:112](src/features/frame-extractor/hooks/useClipRecorder.ts#L112), [useMediaRecorder.ts:38](src/features/text-art/hooks/useMediaRecorder.ts#L38) |
| D12 | Piso `MIN_RECORD_HEIGHT = 240` amplia vídeos pequenos sem avisar | Saída com resolução diferente da pedida | [useClipRecorder.ts:87](src/features/frame-extractor/hooks/useClipRecorder.ts#L87) |

D01–D04, D06, D07 e D09–D12 desaparecem por construção na exportação offline.
D05 deixa de importar (não há prazo de tempo real a cumprir). D08 é resolvido no
componente unificado de player.

---

## Duplicações a eliminar

Levantamento que originou a FASE 13.

| Duplicação | Ocorrências |
|---|---|
| Efeito de rastreio de `currentTime` / `duration` | [ClipSection.tsx:48-67](src/features/frame-extractor/components/ClipSection.tsx#L48-L67), [TextArtPage.tsx:66-85](src/features/text-art/components/TextArtPage.tsx#L66-L85), [useVideoPlayer.ts:27-50](src/shared/hooks/useVideoPlayer.ts#L27-L50) |
| Duas barras de busca simultâneas para o mesmo vídeo | `<input>` interno do [VideoPlayer.tsx:47](src/shared/components/VideoPlayer.tsx#L47) + [SeekBarWithSegments.tsx:40](src/shared/components/SeekBarWithSegments.tsx#L40), ambas com `data-video-seek` |
| Segmentos em dois stores com CRUD e validação próprios | `frameExtractorStore.segments`, `textArtStore.segments` |
| Estado de gravação em dois stores | `recordingState` nos mesmos dois stores |
| Controles de gravação | [RecordingControls.tsx](src/features/text-art/components/RecordingControls.tsx) vs. bloco embutido em [ClipSection.tsx:113-226](src/features/frame-extractor/components/ClipSection.tsx#L113-L226) |
| Hooks de gravação ~90% idênticos | [useClipRecorder.ts](src/features/frame-extractor/hooks/useClipRecorder.ts) e [useMediaRecorder.ts](src/features/text-art/hooks/useMediaRecorder.ts) |
| Wrapper de `SegmentEditor` | [text-art/components/SegmentEditor.tsx](src/features/text-art/components/SegmentEditor.tsx) sobre o compartilhado |
| FPS detectado fica preso no `VideoPlayer` | [VideoPlayer.tsx:25](src/shared/components/VideoPlayer.tsx#L25) — gravador, passo de quadro e GIF precisam dele |

---

## FASE 10 — Rede de segurança de testes

Nenhuma linha do pipeline é alterada antes desta fase. Os testes aqui **devem falhar**
contra o código atual — é o "Red" do ciclo inteiro. Sem eles não há como afirmar que
o engasgo sumiu.

| ID | Task | Testes | Status |
|---|---|---|---|
| T096 | Fixture determinística: gerar no `global-setup` um vídeo **CFR** (25 fps, 4 s, 320×180) via `mediabunny` (`Output` + `CanvasSource.add(t, 1/25)`), com cada quadro pintado numa cor que codifica seu índice (`r = idx & 0xff`, `g`/`b` como verificação) | E2E: fixture existe, `Input` relê 100 quadros com deltas de 40 ms | ☐ |
| T097 | Fixture CFR **com trilha de áudio**: tom cuja frequência muda a cada 0,5 s (permite localizar o instante da fonte a partir do áudio exportado) | E2E: faixa de áudio presente, duração declarada correta | ☐ |
| T098 | `e2e/clipAnalysis.ts` — analisador que abre o arquivo baixado com `mediabunny.Input` e devolve `{ duração declarada, nº de quadros, timestamps, índices de origem lidos da cor }` | Vitest: parsing dos índices a partir de amostras de cor sintéticas | ☐ |
| T099 | Asserções de qualidade reutilizáveis: `assertCadenciaConstante` (desvio máx. entre deltas ≤ 1 ms), `assertSemQuadroDuplicado`, `assertSemBuracoNaEmenda`, `assertDuracaoDeclarada` | Vitest: cada asserção falha com entrada sintética defeituosa | ☐ |
| T100 | `[e2e]` Frame Extractor: exportar 1 segmento de 1 s → aplicar as 4 asserções (**Red** contra o código atual — D02, D03, D04, D07) | E2E: cadência, duração e quadros-limite exatos | ☐ |
| T101 | `[e2e]` Frame Extractor: exportar 3 segmentos não contíguos → asserção de emenda (**Red** — D01) | E2E: nenhum quadro repetido no ponto de junção; nº de quadros = soma esperada | ☐ |
| T102 | `[e2e]` Frame Extractor: segmentos fora de ordem e sobrepostos → saída ordenada e sem duplicação (**Red** — D10) | E2E: índices de origem monotônicos | ☐ |
| T103 | `[e2e]` Frame Extractor: último segmento terminando na duração do vídeo → exportação encerra sozinha (**Red** — D09) | E2E: download recebido sem clicar em "Parar" | ☐ |
| T104 | `[e2e]` TextArt: exportar segmento com overlay de texto animado → overlay presente nos quadros certos e cadência constante (**Red** — D03, D04, D05) | E2E: cor do overlay presente na janela de tempo declarada | ☐ |
| T105 | `[e2e]` TextArt: exportar com `blurredBgMode` ligado → 9:16 e cadência constante (**Red** — D05) | E2E: proporção 9:16 e sem quadro descartado | ☐ |
| T106 | `[e2e]` A/V: exportar com áudio → frequência do tom em cada instante corresponde ao trecho de origem (**Red** — D11) | E2E: análise FFT por janela, desvio ≤ 40 ms | ☐ |

**Critério de saída da fase:** T100–T106 documentadamente vermelhos, com o modo de falha
de cada um anotado. Esses números são a linha de base contra a qual a FASE 11 é medida.

---

## FASE 11 — Núcleo de exportação offline

Módulo novo em `src/shared/export/`, sem dependência de React. Toda a lógica é testável
em Vitest com fontes sintéticas; a integração com WebCodecs é coberta pelos `[e2e]` da FASE 10.

| ID | Task | Testes | Status |
|---|---|---|---|
| T107 | `openMediaInput(file): Promise<MediaInput>` — abre com `Input` + `BlobSource`, expõe faixas de vídeo/áudio, fps, dimensões e duração; erro tipado quando o codec não é decodificável | Vitest com `Input` mockado: faixas expostas, erro tipado | ☐ |
| T108 | `buildTimeline(segments, duration, fps)` — ordena por `start`, funde sobreposições, limita à duração, descarta segmentos degenerados e devolve `{ trechos, quadrosTotais, mapa tempoSaída → tempoFonte }` (D10) | Vitest: 12 casos (fora de ordem, sobrepostos, adjacentes, além da duração, vazios, invertidos) | ☐ |
| T109 | `FrameComposer` — contrato `(quadro, contexto) => void` que desenha um `VideoSample` no canvas de saída. Implementação `passthroughComposer` (cópia, com redimensionamento opcional) | Vitest: `drawImage` com as dimensões calculadas; dimensões sempre pares | ☐ |
| T110 | `exportClipVideo` — para cada trecho, `VideoSampleSink.samples(início, fim)`; desenha via composer; `CanvasSource.add(tSaída, 1/fps)` com timestamps **contínuos** entre trechos (D01, D02, D03, D04) | Vitest com sinks/sources falsos: timestamps contínuos e monotônicos, nº de quadros = `buildTimeline` | ☐ |
| T111 | Gestão de memória e backpressure: `VideoSample.close()` sempre em `finally`; `await source.add(...)` a cada quadro | Vitest: `close` chamado 1× por quadro, inclusive quando o composer lança | ☐ |
| T112 | `exportClipAudio` — `AudioBufferSink` recortado nos mesmos limites, concatenado sem intervalo em `AudioBufferSource`; opção "sem áudio" não cria a faixa (D11) | Vitest: soma das amostras = duração da timeline; sem áudio → nenhuma faixa | ☐ |
| T113 | Seleção de contêiner e codec: MP4/H.264+AAC direto, WebM/VP9+Opus alternativo; `canEncode` consultado antes de iniciar (D07) | Vitest: formato escolhido por preferência e por suporte reportado | ☐ |
| T114 | Progresso e cancelamento: callback `onProgress(0..1)` por quadro e `AbortSignal` que fecha `Input` e `Output` sem vazar | Vitest: progresso monotônico; abort interrompe e libera | ☐ |
| T115 | `checkExportSupport(file)` — guarda de suporte: verifica `VideoDecoder`/`VideoEncoder` e o codec da fonte **antes** de habilitar o botão, devolvendo o motivo exato da recusa | Vitest: true/false conforme globals; motivo por tipo de recusa | ☐ |
| T116 | `exportClip` — fachada que orquestra T107–T115 e devolve `Blob` + metadados; erros tipados (`CodecNaoSuportado`, `FonteIlegivel`, `Cancelado`) que a interface traduz em mensagem | Vitest: fluxo feliz e cada ramo de erro | ☐ |

---

## FASE 12 — Integração nas duas ferramentas

| ID | Task | Testes | Status |
|---|---|---|---|
| T117 | `useClipExport(fonte, composer)` — hook único que substitui `useClipRecorder` e a parte de gravação de `useMediaRecorder`: estado (`idle` / `exporting` / `error`), progresso, cancelamento, download | Vitest: transições de estado; `downloadBlob` chamado com o nome certo | ☐ |
| T118 | Exclusão de `useClipRecorder`, `useMediaRecorder`, `recorderMime` e `convertToMp4` — com o MP4 escrito direto pelo `Output`, todo o caminho de `MediaRecorder` vira código morto, junto com o aquecimento de encoder, o guarda de `blob.size < 2048` e os `alert()` de falha | `tsc -b` limpo; nenhuma importação órfã; testes dos hooks removidos junto | ☐ |
| T119 | Frame Extractor migrado para `useClipExport` com `passthroughComposer`; `ClipSection` passa a mostrar progresso real em vez de "Salvar trecho"/"Parar" | RTL: barra de progresso; botão cancelar; T100–T103 verdes | ☐ |
| T120 | `overlayComposer` do TextArt — desenha quadro + overlays no tempo da fonte + modo 9:16 borrado, reaproveitando `drawOverlay` e `drawBlurredBg` sem passar pelo canvas de pré-visualização (D05) | Vitest: ordem das chamadas no ctx; tempo do overlay = tempo da fonte, não `performance.now()` | ☐ |
| T121 | TextArt migrado para `useClipExport` com `overlayComposer`. A duração da saída vem sempre dos instantes inicial e final do trecho — com vídeo, decodificando a fonte; com imagem estática, gerando `(fim − início) × fps` quadros da mesma imagem | RTL + `[e2e]`: T104, T105 verdes; imagem estática de trecho 0→3 s produz vídeo de 3 s | ☐ |
| T121a | Editor de trechos disponível também para imagem estática: hoje o bloco é condicionado a `info.type === 'video'` ([TextArtPage.tsx:303](src/features/text-art/components/TextArtPage.tsx#L303)), o que deixa a imagem sem como declarar início e fim | RTL: editor presente com imagem carregada; trecho declarado alimenta a exportação | ☐ |
| T121b | Relógio da pré-visualização de imagem estática passa a percorrer o trecho, em vez do laço infinito de `performance.now()` ([useCanvasRenderer.ts:287](src/features/text-art/hooks/useCanvasRenderer.ts#L287)) — pré-visualização e arquivo exportado passam a mostrar a mesma coisa | Vitest: `drawOverlay` recebe tempo dentro de `[início, fim]`; RTL: animação reinicia no início do trecho | ☐ |
| T122 | `MIN_RECORD_HEIGHT` deixa de existir; resolução de saída respeitada exatamente, com dimensões pares (D12) | Vitest: 100×100 sai 100×100; ímpar vira par por arredondamento | ☐ |
| T123 | Opção "Formato" passa a MP4 / WebM escritos direto pelo `Output`; some a escolha "MKV (rápido) / MP4 (compatível)", que só existia porque o muxer MP4 do `MediaRecorder` gerava timestamps deslocados | RTL: seleção de formato reflete no `Output`; nenhuma etapa de conversão pós-exportação | ☐ |
| T124 | Estado de exportação unificado: um único `exportState` compartilhado, removido de `frameExtractorStore` e `textArtStore` | Vitest: store compartilhado; ferramentas não têm mais `recordingState` próprio | ☐ |

**Critério de saída da fase:** T100–T106 verdes. Engasgo, congelamento na emenda e duração
ausente deixam de reproduzir.

---

## FASE 13 — Componente único de player

Objetivo do segundo pedido: player, controles de tela e teclado num só componente, usado
pelas duas ferramentas. O TextArt continua exibindo o canvas como superfície visível e o
`<video>` oculto — a diferença é que passa a ser o **mesmo** componente, configurado por prop.

```
shared/player/
  VideoWorkbench.tsx      # composição pronta: superfície + transporte + timeline + trechos
  VideoPlayerProvider.tsx # contexto: dá acesso ao controlador sem prop drilling
  PlayerSurface.tsx       # <video> visível OU oculto atrás de um canvas externo
  PlayerTransport.tsx     # play/pause, reverso, ±1 quadro, mudo, tempo, seletor de fps
  PlayerTimeline.tsx      # barra ÚNICA de busca, com os segmentos desenhados
  useVideoController.ts   # dono do elemento: estado, fps, passo de quadro, reverso
  useVideoShortcuts.ts    # registro central de atalhos
  segmentsSlice.ts        # fatia Zustand de segmentos, com ordenação e validação
```

| ID | Task | Testes | Status |
|---|---|---|---|
| T125 | `useVideoController(url)` — funde `useVideoPlayer`, `useFrameStep`, `useReversePlayback` e `useFpsDetection` num controlador só; `currentTime` atualizado exclusivamente por `requestVideoFrameCallback` | Vitest via harness: play/pause/seek/mudo/passo/reverso; fps detectado exposto | ☐ |
| T126 | `VideoPlayerProvider` + `useVideoPlayerContext` — consumidores (editor de trechos, exportador, captura de quadro) leem daí em vez de anexar listeners próprios | RTL: consumidor recebe o mesmo `videoRef`; erro claro fora do provider | ☐ |
| T127 | `PlayerSurface` — `<video>` visível com `maxHeight` configurável, ou oculto quando a ferramenta desenha o próprio canvas (`surface="canvas"`) | RTL: os dois modos; `display:none` apenas no modo canvas | ☐ |
| T128 | `PlayerTransport` — botões e seletor de fps, todos ligados ao contexto; desabilitados durante exportação (D08) | RTL: cada botão; estado desabilitado com `exportState !== 'idle'` | ☐ |
| T129 | `PlayerTimeline` — barra **única** com os segmentos desenhados por cima; substitui o `<input>` interno do `VideoPlayer` e o `SeekBarWithSegments` | RTL: uma só barra na árvore; marcas na posição proporcional; seek funciona | ☐ |
| T130 | `useVideoShortcuts` — registro central (`←`/`→` quadro, `Espaço` play/pause, `M` marcar trecho, `I`/`O` início/fim, `Home`/`End`); um único listener, ignorado em campos de formulário e **inteiramente inibido durante a exportação** (D08) | Vitest: cada atalho; nenhum efeito com foco em input; nenhum efeito exportando | ☐ |
| T131 | `segmentsSlice` — fatia Zustand compartilhada com `addSegment` validado, ordenação por `start`, fusão de sobreposição e `clampToDuration` (D10) | Vitest: mesmos 12 casos de T108, agora no nível do store | ☐ |
| T132 | `VideoWorkbench` — composição de superfície + transporte + timeline + editor de trechos + controles de exportação, configurável por props | RTL: monta com as duas configurações (frames / textart) | ☐ |
| T133 | `FrameExtractorPage` migrado para `VideoWorkbench`; `ClipSection` reduzido aos controles de exportação e ao "Usar no TextArt" | RTL: fluxo atual preservado; testes existentes verdes | ☐ |
| T134 | `TextArtPage` migrado para `VideoWorkbench` com `surface="canvas"`; efeito de tempo local removido | RTL: fluxo atual preservado; testes existentes verdes | ☐ |
| T135 | Remoção do código morto: `VideoPlayer`, `SeekBarWithSegments`, `text-art/SegmentEditor`, `useSegments`, e os campos de segmento duplicados nos dois stores | `tsc -b` limpo; nenhuma importação órfã; suíte verde | ☐ |

---

## FASE 14 — Desempenho da pré-visualização e fechamento

Depois que a exportação deixa de depender da reprodução, a pré-visualização pode ser
otimizada livremente — ela não afeta mais o arquivo gerado.

| ID | Task | Testes | Status |
|---|---|---|---|
| T136 | `useCanvasRenderer` passa a redesenhar por `requestVideoFrameCallback` quando a mídia é vídeo pausado ou em reprodução, em vez de `rAF` incondicional | Vitest: nenhum redesenho com vídeo pausado e sem overlay selecionado | ☐ |
| T137 | Fim do re-render por `timeupdate`: tempo corrente exposto por ref + assinatura pontual, para que digitar em campos não dispare redesenho da página | RTL: contador de renders do `VideoWorkbench` estável durante reprodução | ☐ |
| T138 | Mensagem clara quando `checkExportSupport` recusa a fonte: botão de exportar desabilitado com o motivo (codec não suportado, arquivo ilegível), em vez de falhar no meio da exportação | RTL: botão desabilitado e motivo exibido por tipo de recusa | ☐ |
| T139 | Atualizar `README`/`ANALISE-FUNCIONALIDADES.md` com o novo fluxo de exportação e os atalhos consolidados | Revisão manual | ☐ |
| T140 | Medição final: tempo de exportação e cadência para 1080p/30 e 1080p/60, registrados em [DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) (DT-015) | E2E: exportação de 10 s termina em menos que o tempo real | ☐ |

---

## Resumo de contagem

| Fase | Tasks |
|---|---|
| 10 — Rede de segurança de testes | T096–T106 (11) |
| 11 — Núcleo de exportação offline | T107–T116 (10) |
| 12 — Integração nas ferramentas | T117–T124, com T121a e T121b (10) |
| 13 — Player unificado | T125–T135 (11) |
| 14 — Pré-visualização e fechamento | T136–T140 (5) |
| **Total** | **47 tasks** |

---

## Ordem de desenvolvimento

```
FASE 10  (obrigatória primeiro — define o "Red" de tudo)
  → FASE 11 (núcleo offline, isolado, sem tocar na interface)
  → FASE 12 (integração; T100–T106 viram verdes aqui)
  → FASE 13 (player unificado)
  → FASE 14 (desempenho e documentação)
```

As FASES 11 e 13 são independentes entre si e podem ser feitas em paralelo por pessoas
diferentes: a 11 não toca em componentes, a 13 não toca no pipeline de exportação. A
FASE 12 depende das duas e é o ponto de encontro.

## Critérios de aceite do ciclo

1. Trecho exportado com 3 segmentos não contíguos reproduz sem congelamento nas emendas.
2. Cadência constante: desvio máximo entre timestamps consecutivos ≤ 1 ms.
3. Corte exato: primeiro e último quadro de cada segmento correspondem aos índices
   esperados da fonte, com tolerância de 1 quadro.
4. Duração declarada no contêiner igual à soma dos segmentos, com tolerância de 1 quadro.
5. Exportar com a aba em segundo plano produz arquivo idêntico ao de aba em primeiro plano.
6. Áudio sincronizado: desvio ≤ 40 ms em qualquer ponto.
7. Player, controles de tela e atalhos de teclado vivem em um único componente, usado
   pelas duas ferramentas, sem barra de busca duplicada.
8. Um só caminho de exportação: `grep -r "MediaRecorder" src/` não retorna nada, e com ele
   somem o aquecimento de encoder, o guarda de arquivo vazio, o piso de 240 px, a escolha de
   contêiner por tentativa e erro e a conversão pós-gravação.
9. `vitest run`, `playwright test` e `tsc -b` verdes.
