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

**A numeração começa em T104**, e não em T096: os IDs T096–T103 já estão ocupados por
testes E2E de gravação e GIF em [frame-extractor.spec.ts](e2e/frame-extractor.spec.ts),
e são referenciados pelo `grep` do projeto `chrome` em
[playwright.config.ts:29](playwright.config.ts#L29).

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
| D13 | A linha de tempo era limitada pela duração do **contêiner** (o máximo entre as faixas), e não pela da faixa de vídeo | Com o áudio terminando depois do vídeo, o trecho exportado ganha segundos a mais no fim, com o último quadro congelado | [openMediaInput.ts](src/shared/export/openMediaInput.ts) — relatado em uso, corrigido depois da FASE 14 |
| D14 | O quadro da fonte era escolhido por "o último que começou antes do instante pedido", critério que só vale quando as duas grades de tempo coincidem | Com fps fracionário (29,97), um terço dos quadros sai duplicado e outro terço é descartado — trepidação na saída | [exportClipVideo.ts](src/shared/export/exportClipVideo.ts) — relatado em uso, corrigido depois da FASE 14 |
| D15 | O `global-setup` escrevia a fixture do `MediaRecorder` sem verificar se ela tinha bytes | Um pico de CPU faz o gravador devolver zero chunk; o arquivo de 0 byte é escrito em silêncio e o teste falha depois com "unsupported or unrecognizable format", como se o defeito fosse do código sob teste | [e2e/global-setup.ts](e2e/global-setup.ts) — só na geração de fixtures; nada em `src/` |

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

Todas eliminadas na FASE 13. As duas últimas linhas foram resolvidas por consequência: com o
`useVideoController` como dono do elemento, o fps detectado passou a ser propriedade do
controlador, e o wrapper de `SegmentEditor` perdeu a razão de existir quando o editor passou a
ler a fatia de trechos direto do store da ferramenta.

O D08 do inventário acima também morre aqui: `useVideoShortcuts` é o único listener de teclado
do player, e ele não faz nada enquanto `exportStore.status === 'exporting'`.

---

## FASE 10 — Rede de segurança de testes

Nenhuma linha do pipeline é alterada antes desta fase. Os testes T108–T114 **devem falhar**
contra o código atual — é o "Red" do ciclo inteiro. Sem eles não há como afirmar que
o engasgo sumiu.

Eles nascem anotados com **`test.fail()`**, que afirma "este teste deve falhar": a suíte
padrão continua verde durante as FASES 11 e 12, e o modo de falha fica registrado. Quando a
FASE 12 corrigir o pipeline, cada `test.fail()` passa a falhar por ter tido sucesso —
forçando a remoção da anotação. É o Red do TDD de forma verificável, e não uma suíte
quebrada por semanas.

| ID | Task | Testes | Status |
|---|---|---|---|
| T104 | Fixture determinística: gerar no `global-setup` um vídeo **CFR** (25 fps, 4 s, 320×180) via `mediabunny` (`Output` + `CanvasSource.add(t, 1/25)`), com o índice de cada quadro gravado em **blocos binários** preto/branco (ver DT-022) | E2E: fixture existe, `Input` relê 100 quadros com deltas de 40 ms e índices 0–99 | ☑ |
| T105 | Fixture CFR **com trilha de áudio**: tom cuja frequência muda a cada 0,5 s (permite localizar o instante da fonte a partir do áudio exportado) | E2E: faixa de áudio presente, duração declarada correta | ☑ |
| T106 | `e2e/clipAnalysis.ts` — analisador que abre o arquivo baixado com `mediabunny.Input` **dentro da página** (decodificar exige WebCodecs, que o Node não tem) e devolve `{ duração declarada, nº de quadros, timestamps, índices de origem lidos dos blocos }` | Vitest: leitura do índice a partir de amostras sintéticas de blocos (20 casos) | ☑ |
| T107 | Verificadores de qualidade reutilizáveis em `src/test/clipQuality.ts`: `checkConstantCadence` (desvio máx. entre deltas ≤ 1 ms), `checkNoJoinFreeze`, `checkNoDuplicateSourceFrames`, `checkAllFramesReadable`, `checkMonotonicIndices`, `checkDeclaredDuration`, `checkIndexRange` | Vitest: cada verificador falha com entrada sintética defeituosa (26 casos) | ☑ |
| T108 | `[e2e]` Frame Extractor: exportar 1 segmento de 1 s → aplicar as asserções (**Red** — D02, D03, D04, D07) | E2E: cadência, duração e quadros-limite exatos | ☑ |
| T109 | `[e2e]` Frame Extractor: exportar 3 segmentos não contíguos → asserção de emenda (**Red** — D01) | E2E: nenhum quadro repetido no ponto de junção; nº de quadros = soma esperada | ☑ |
| T110 | `[e2e]` Frame Extractor: segmentos fora de ordem e sobrepostos → saída ordenada e sem duplicação (**Red** — D10) | E2E: índices de origem monotônicos | ☑ |
| T111 | `[e2e]` Frame Extractor: trecho no fim do vídeo → encerra sozinho e traz só os quadros marcados (**Red** — D02) | E2E: duração correta e faixa de índices correta | ☑ |
| T111b | `[e2e]` Frame Extractor: trecho cujo fim **passa** da duração → a exportação não trava (**Red** — D09). Acrescentado ao escrever o T111: com o fim coincidindo exatamente com a duração o encerramento automático funciona; D09 só morde além dela | E2E: download chega sem clicar em "Parar" | ☑ |
| T112 | `[e2e]` TextArt: exportar segmento com overlay de texto → overlay desenhado em todos os quadros e cadência constante (**Red** — D03, D04, D05). Overlay **estático**: a animação não tem interface para um teste E2E acionar — ver T129c | E2E: região central escura em todos os quadros (texto preto) | ☑ |
| T113 | `[e2e]` TextArt: exportar com `blurredBgMode` ligado → 9:16 e cadência constante (**Red** — D05) | E2E: proporção 9:16 e cadência | ☑ |
| T114 | `[e2e]` A/V: exportar 3 segmentos com áudio → o tom em cada instante corresponde ao da fonte (**Red** — D11) | E2E: Goertzel por janela, tolerância de 40 ms | ☑ |

### Modos de falha observados

Critério de saída da fase, cumprido: `33 expected, 0 unexpected, 0 flaky` na suíte E2E
completa (`npx playwright test --project=chromium --workers=1`) — os oito testes abaixo
falham sob `test.fail()` e todos os testes pré-existentes seguem verdes.

> **A suíte rodou serial durante as FASES 10 e 11** — `workers: 1` fixado no
> [playwright.config.ts](playwright.config.ts). Em paralelo, o T102 (pré-existente, gravação
> com áudio) falhava de forma intermitente: com a CPU disputada, um segmento de 1 s gravava
> 4,35 s, porque o `timeupdate` que deveria encerrar a gravação chegava tarde. Não era
> regressão — era o D02/D05 se manifestando sob carga. **A FASE 12 devolveu o paralelismo:**
> sem reprodução em tempo real, a exportação demora mais com a CPU ocupada, mas produz o mesmo
> arquivo. A suíte completa, agora com 35 testes, roda em 2,2 min.

| Teste | Defeito | Falha observada |
|---|---|---|
| T108 | D03/D04 | `cadência irregular: deltas entre 13.0 ms e 143.0 ms (desvio de 130.0 ms, tolerância 1 ms)` — o passo deveria ser 40 ms fixos |
| T109 | D01 | `quadro congelado entre os quadros 1 e 2: intervalo de 69.0 ms, acima do limite de 60.0 ms` |
| T110 | D10 | `salto para trás na fonte: posição 17 traz o quadro 63 e a posição 18 traz o quadro 11` |
| T111 | D02 | `quadros fora do trecho pedido: lidos de 0 a 99, esperado de 88 a 99` — o clipe começa com o quadro da posição antiga do vídeo, porque a captura arranca antes de o seek inicial concluir |
| T111b | D09 | Nenhum download em 15 s: `currentTime >= seg.end` nunca se cumpre e nada encerra a gravação |
| T112 | D03/D04/D05 | `cadência irregular: deltas entre 0.0 ms e 51.0 ms` — o delta zero é um quadro duplicado |
| T113 | D05 | `cadência irregular: deltas entre 3.0 ms e 57.0 ms` — o pior jitter medido, com o `blur(24px)` por quadro |
| T114 | D11 | `em 0.450 s do clipe soa 220 Hz, mas a fonte em 1.250 s toca 294 Hz` (9 janelas) — depois da primeira emenda o áudio continua no trecho anterior enquanto o vídeo já saltou |

Dois achados que corrigem premissas do plano:

- **D09 não reproduz** quando o fim do segmento coincide com a duração do vídeo — nesse caso
  o encerramento automático funciona. Só trava quando o fim a ultrapassa, o que originou o
  T111b. O T111 continua vermelho, mas por D02.
- **D11 não reproduz** com um único segmento: a sincronia A/V de um trecho contínuo está
  correta dentro de 40 ms. A defasagem aparece a partir da primeira emenda, como a descrição
  do defeito previa ("se acumula a cada emenda"). O T114 foi reescrito com três segmentos.

---

## FASE 11 — Núcleo de exportação offline

Módulo novo em `src/shared/export/`, sem dependência de React. Toda a lógica é testável
em Vitest com fontes sintéticas; a integração com WebCodecs é coberta pelos `[e2e]` da FASE 10.

| ID | Task | Testes | Status |
|---|---|---|---|
| T115 | `openMediaInput(file): Promise<MediaInput>` — abre com `Input` + `BlobSource`, expõe faixas de vídeo/áudio, fps, dimensões e duração; erro tipado quando o codec não é decodificável | Vitest com `Input` mockado: faixas expostas, erro tipado (12 casos) | ☑ |
| T116 | `buildTimeline(segments, duration, fps)` — ordena por `start`, funde sobreposições, limita à duração, descarta segmentos degenerados e devolve `{ trechos, quadrosTotais, mapa tempoSaída → tempoFonte }` (D10) | Vitest: 17 casos (fora de ordem, sobrepostos, adjacentes, contidos, além da duração, vazios, invertidos, `sourceTimeAt`) | ☑ |
| T117 | `FrameComposer` — contrato `(quadro, contexto) => void` que desenha um `VideoSample` no canvas de saída. Implementação `passthroughComposer` (cópia, com redimensionamento opcional) | Vitest: `draw` com as dimensões calculadas; dimensões sempre pares (10 casos) | ☑ |
| T118 | `exportClipVideo` — para cada trecho, `VideoSampleSink.samples(início, fim)`; desenha via composer; `CanvasSource.add(tSaída, 1/fps)` com timestamps **contínuos** entre trechos (D01, D02, D03, D04) | Vitest com sinks/sources falsos: timestamps contínuos e monotônicos, nº de quadros = `buildTimeline` | ☑ |
| T119 | Gestão de memória e backpressure: `VideoSample.close()` sempre em `finally`; `await source.add(...)` a cada quadro | Vitest: `close` chamado 1× por quadro, inclusive quando o composer lança; ordem `compose → add` serializada | ☑ |
| T120 | `exportClipAudio` — `AudioBufferSink` recortado nos mesmos limites, concatenado sem intervalo em `AudioBufferSource`; opção "sem áudio" não cria a faixa (D11) | Vitest: soma das amostras = duração da timeline; sem áudio → nenhuma faixa (9 casos) | ☑ |
| T121 | Seleção de contêiner e codec: MP4/H.264+AAC direto, WebM/VP9+Opus alternativo; `canEncodeVideo` consultado antes de iniciar (D07) | Vitest: formato escolhido por preferência e por suporte reportado (8 casos) | ☑ |
| T122 | Progresso e cancelamento: callback `onProgress(0..1)` por quadro e `AbortSignal` que fecha `Input` e `Output` sem vazar | Vitest: progresso monotônico; abort interrompe e libera | ☑ |
| T123 | `checkExportSupport(file)` — guarda de suporte: verifica `VideoDecoder`/`VideoEncoder` e o codec da fonte **antes** de habilitar o botão, devolvendo o motivo exato da recusa | Vitest: true/false conforme globals; motivo por tipo de recusa (7 casos) | ☑ |
| T124 | `exportClip` — fachada que orquestra T115–T123 e devolve `Blob` + metadados; erros tipados (`CodecNaoSuportado`, `FonteIlegivel`, `Cancelado`) que a interface traduz em mensagem | Vitest: fluxo feliz e cada ramo de erro (13 casos) | ☑ |

Arquivos em `src/shared/export/`: `types.ts`, `openMediaInput.ts`, `buildTimeline.ts`, `composer.ts`,
`exportClipVideo.ts`, `exportClipAudio.ts`, `selectOutputFormat.ts`, `checkExportSupport.ts`,
`exportClip.ts` e `index.ts`. **87 testes verdes**, `tsc -b` limpo. Nenhum arquivo existente foi
alterado — o módulo ainda não é importado por ninguém, como previsto na ordem de desenvolvimento.

### Decisões tomadas durante a implementação

| Ponto | Decisão | Motivo |
|---|---|---|
| Quarto erro tipado | Acrescentado `TrechoVazio` aos três previstos no T124 | Com a validação do T116, uma lista de trechos todos degenerados produziria um arquivo vazio em silêncio. Agora é recusa explícita, antes de abrir o codificador |
| `sink: null` no `exportClipVideo` | O compositor recebe `null` e a cadência é mantida | É o caminho da imagem estática do TextArt (T129) — a duração continua vindo só do trecho (DT-017), sem um segundo mecanismo |
| Áudio indecodificável | `openMediaInput` ignora a faixa e o trecho sai mudo | Recusar a exportação inteira por causa do áudio seria pior para o usuário do que entregar o vídeo |
| Nenhum codec de áudio disponível | `selectOutputFormat` devolve `audioCodec: null` em vez de lançar | Mesmo motivo. Só lança `CodecNaoSuportado` quando não há codec de **vídeo** |
| Fonte de áudio mais curta que o trecho | Completada com silêncio até a duração do vídeo | Áudio mais curto deslocaria tudo o que vem depois — é a dessincronia do D11 reaparecendo por outro caminho |
| Fusão de trechos adjacentes | `[0,1]` + `[1,2]` viram um trecho só | Na saída não haveria emenda entre eles; tratar como dois trechos só criaria um ponto de junção artificial |
| Tolerância de 1 µs ao casar instantes | `EPSILON = 1e-6` em `exportClipVideo` | `3 * (1/30)` é menor que `3/30` por 1e-17; sem folga o quadro certo seria descartado e a saída ganharia um quadro repetido |
| Canais e taxa do `AudioBufferSource` | Não são passados na configuração | `AudioEncodingConfig` não os declara: vêm de cada `AudioBuffer` entregue (confirmado em `encode.d.ts`) |
| fps não mensurável | Cai em 30 fps (`FALLBACK_FPS`) | Uma faixa sem pacotes suficientes não pode travar a exportação |

> **Verificado na FASE 12.** Os testes desta fase usam dublês de `VideoSampleSink` e
> `CanvasSource` escritos a partir da API declarada em
> `node_modules/mediabunny/dist/modules/src/`, e a dúvida registrada aqui era se a
> semântica assumida — `samples(início, fim)` entregar primeiro o quadro que **contém**
> o instante inicial, e `CanvasSource.add(t, d)` gravar o timestamp tal como recebido —
> corresponderia ao comportamento real. Correspondeu: T108–T114 ficaram verdes contra
> WebCodecs de verdade na primeira execução, sem nenhum ajuste no núcleo.

---

## FASE 12 — Integração nas duas ferramentas

| ID | Task | Testes | Status |
|---|---|---|---|
| T125 | `useClipExport(fonte, composer)` — hook único que substitui `useClipRecorder` e a parte de gravação de `useMediaRecorder`: estado (`idle` / `exporting` / `error`), progresso, cancelamento, download | Vitest: transições de estado; `downloadBlob` chamado com o nome certo (9 casos) | ☑ |
| T126 | Exclusão de `useClipRecorder`, `useMediaRecorder`, `recorderMime` e `convertToMp4` — com o MP4 escrito direto pelo `Output`, todo o caminho de `MediaRecorder` vira código morto, junto com o aquecimento de encoder, o guarda de `blob.size < 2048` e os `alert()` de falha | `tsc -b` limpo; nenhuma importação órfã; testes dos hooks removidos junto | ☑ |
| T127 | Frame Extractor migrado para `useClipExport` com `passthroughComposer`; `ClipSection` passa a mostrar progresso real em vez de "Salvar trecho"/"Parar" | RTL: barra de progresso; botão cancelar; T108–T111 verdes (21 casos) | ☑ |
| T128 | `overlayComposer` do TextArt — desenha quadro + overlays no tempo da fonte + modo 9:16 borrado, reaproveitando `drawOverlay` e `drawBlurredBg` sem passar pelo canvas de pré-visualização (D05) | Vitest: ordem das chamadas no ctx; tempo do overlay = tempo da fonte, não `performance.now()` (6 casos) | ☑ |
| T129 | TextArt migrado para `useClipExport` com `overlayComposer`. A duração da saída vem sempre dos instantes inicial e final do trecho — com vídeo, decodificando a fonte; com imagem estática, gerando `(fim − início) × fps` quadros da mesma imagem | RTL + `[e2e]`: T112, T113 verdes; imagem estática de trecho 0→3 s produz vídeo de 3 s | ☑ |
| T129a | Editor de trechos disponível também para imagem estática: o bloco era condicionado a `info.type === 'video'`, o que deixava a imagem sem como declarar início e fim | RTL: editor presente com imagem carregada; trecho declarado alimenta a exportação | ☑ |
| T129b | Relógio da pré-visualização de imagem estática passa a percorrer o trecho, em vez do laço infinito de `performance.now()` — pré-visualização e arquivo exportado passam a mostrar a mesma coisa | Vitest: `drawOverlay` recebe tempo dentro de `[início, fim]` (8 + 1 casos) | ☑ |
| T129c | **Interface de animação de overlay.** Descoberto ao escrever o T112: a animação existe no store e em `resolveAnimation`, mas não tem UI — [AnimationEditor.tsx](src/features/text-art/components/AnimationEditor.tsx) não era renderizado em lugar nenhum e guardava o estado só localmente. Renderizado no `TextArtPage` e ligado a `updateOverlay({ animation })` | RTL: cada campo escreve no store; desabilitado para overlay de imagem (11 casos). T112b cobre a variante animada | ☑ |
| T130 | `MIN_RECORD_HEIGHT` deixa de existir; resolução de saída respeitada exatamente, com dimensões pares (D12) | Vitest: 100×100 sai 100×100; ímpar vira par por arredondamento (já em `composer.test.ts`) | ☑ |
| T131 | Opção "Formato" passa a MP4 / WebM escritos direto pelo `Output`; some a escolha "MKV (rápido) / MP4 (compatível)", que só existia porque o muxer MP4 do `MediaRecorder` gerava timestamps deslocados | RTL: seleção de formato reflete no `Output`; nenhuma etapa de conversão pós-exportação | ☑ |
| T132 | Estado de exportação unificado: um único `exportState` compartilhado, removido de `frameExtractorStore` e `textArtStore` | Vitest: store compartilhado; ferramentas não têm mais `recordingState` próprio (6 casos) | ☑ |

**Critério de saída da fase, cumprido:** `35 passed` na suíte E2E completa, com o `test.fail()`
removido de T108–T114. Engasgo, congelamento na emenda e duração ausente não reproduzem mais.

Arquivos novos: `src/shared/stores/exportStore.ts`, `src/shared/components/ExportProgress.tsx`,
`src/shared/export/{useClipExport,describeExportError,effectiveSegments}.ts`,
`src/features/text-art/utils/{overlayComposer,drawBlurredBg,stillTimeline,simpleAnimation}.ts`,
`src/features/text-art/components/ExportControls.tsx`. Apagados: `useClipRecorder`,
`useMediaRecorder`, `RecordingControls`, `recorderMime`, `convertToMp4` e o tipo
`RecordingState`. **785 testes verdes** em 107 arquivos, `tsc -b` limpo.

### Decisões tomadas durante a implementação

| Ponto | Decisão | Motivo |
|---|---|---|
| Rótulo dos botões | "Salvar trecho" → **"Exportar trecho"**; "Iniciar gravação" → **"Exportar vídeo"**; os seletores dos E2E acompanharam | Não há mais gravação: a palavra descrevia um mecanismo que deixou de existir. O critério de saída falava em só remover o `test.fail()`, mas manter o nome antigo seria preservar a mentira que a FASE 12 veio desfazer |
| TextArt sem trecho marcado | Exporta a mídia inteira, via `fullWhenEmpty` em `exportClip` | É o que o TextArt sempre fez ao gravar sem marcar nada. A decisão fica onde a duração da fonte é conhecida, em vez de a interface ter de adivinhá-la antes de abrir o arquivo |
| Duração da imagem estática | Campo "Duração (s)" no store, padrão 10 s | Uma imagem não tem duração própria, e sem um limite não há linha de tempo em que marcar trechos nem barra de busca a desenhar |
| Interface de animação | Modelo simples (tipo + início/fim), traduzido para `enter`/`loop`/`exit` em `simpleAnimation.ts` | O modelo de três fases do store é mais expressivo do que o usuário precisa declarar. A tradução é pura e testada nos dois sentidos; `typewriter` fica sem interface e é reportado como "nenhuma" em vez de mentir |
| "Piscante" | Troca os campos início/fim por um campo "Ciclo (s)" | `blink` não tem janela, tem período. Reaproveitar os mesmos dois campos exigiria explicar que ali eles significam outra coisa |
| Duração mínima de fase | `MIN_DURATION = 0.001` s | Início e fim iguais dariam divisão por zero em `resolveAnimation`. Com o mínimo, a mesma entrada vira um corte seco — que é o que o usuário quis dizer |
| Resolução de saída do TextArt | `outputSize` explícito = dimensões do canvas de edição | As coordenadas dos overlays são as desse canvas; qualquer outra escala deslocaria todos eles (DT-023) |
| `mediaRef` exposto pelo `useCanvasRenderer` | O hook devolve a mídia carregada além do canvas | A exportação de imagem estática precisa do `<img>` já decodificado para desenhá-lo N vezes; carregá-lo de novo duplicaria trabalho e estado |
| Progresso e falha na página | `ExportProgress` compartilhado, com `role="alert"` | Os `alert()` de falha bloqueavam a aba e não diziam o que fazer. A mensagem tipada de `describeExportError` cabe na própria seção |
| Paralelismo do Playwright | `workers: 1` removido do [playwright.config.ts](playwright.config.ts) | A exportação deixou de depender de tempo real: com a CPU disputada ela demora mais, mas produz o mesmo arquivo. A suíte inteira roda em 2,2 min |

> **Um achado que só a cadência exata revelou.** O `assertRecordingPlaysContent` amostrava o
> clipe a cada 100 ms — exatamente o período com que a fixture alterna a cor de fundo. Enquanto
> a gravação era em tempo real, o jitter dela desalinhava as amostras e o problema não aparecia.
> Com a exportação offline a cadência é exata, o alias vira certeza e o T103 passou a ler o
> clipe inteiro como se fosse estático (`maxDist` de 1,58 contra o mínimo de 40). O período de
> amostragem passou a 37 ms. O teste estava certo; era a amostragem que dependia do defeito.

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
  timeSource.ts           # o instante corrente fora do React (acrescentado — DT-020)
```

| ID | Task | Testes | Status |
|---|---|---|---|
| T133 | `useVideoController(url)` — funde `useVideoPlayer`, `useFrameStep`, `useReversePlayback` e `useFpsDetection` num controlador só; `currentTime` atualizado exclusivamente por `requestVideoFrameCallback` | Vitest via harness: play/pause/seek/mudo/passo/reverso; fps detectado exposto (19 casos) | ☑ |
| T134 | `VideoPlayerProvider` + `useVideoPlayerContext` — consumidores (editor de trechos, exportador, captura de quadro) leem daí em vez de anexar listeners próprios | RTL: consumidor recebe o mesmo `videoRef`; erro claro fora do provider (5 casos) | ☑ |
| T135 | `PlayerSurface` — `<video>` visível com `maxHeight` configurável, ou oculto quando a ferramenta desenha o próprio canvas (`surface="canvas"`) | RTL: os dois modos; `display:none` apenas no modo canvas (5 casos) | ☑ |
| T136 | `PlayerTransport` — botões e seletor de fps, todos ligados ao contexto; desabilitados durante exportação (D08) | RTL: cada botão; estado desabilitado com `exportState !== 'idle'` (8 casos) | ☑ |
| T137 | `PlayerTimeline` — barra **única** com os segmentos desenhados por cima; substitui o `<input>` interno do `VideoPlayer` e o `SeekBarWithSegments` | RTL: uma só barra na árvore; marcas na posição proporcional; seek funciona (6 casos) | ☑ |
| T138 | `useVideoShortcuts` — registro central (`←`/`→` quadro, `Espaço` play/pause, `M` marcar trecho, `I`/`O` início/fim, `Home`/`End`); um único listener, ignorado em campos de formulário e **inteiramente inibido durante a exportação** (D08) | Vitest: cada atalho; nenhum efeito com foco em input; nenhum efeito exportando (12 casos) | ☑ |
| T139 | `segmentsSlice` — fatia Zustand compartilhada com `addSegment` validado, ordenação por `start`, fusão de sobreposição e `clampToDuration` (D10) | Vitest: 20 casos no nível do store + 14 de `normalizeSegments`, a regra que o T116 passou a reusar | ☑ |
| T140 | `VideoWorkbench` — composição de superfície + transporte + timeline + editor de trechos + controles de exportação, configurável por props | RTL: monta com as duas configurações (frames / textart) (10 casos) | ☑ |
| T141 | `FrameExtractorPage` migrado para `VideoWorkbench`; `ClipSection` reduzido aos controles de exportação e ao "Usar no TextArt" | RTL: fluxo atual preservado; testes existentes verdes (15 casos) | ☑ |
| T142 | `TextArtPage` migrado para `VideoWorkbench` com `surface="canvas"`; efeito de tempo local removido | RTL: fluxo atual preservado; testes existentes verdes | ☑ |
| T143 | Remoção do código morto: `VideoPlayer`, `SeekBarWithSegments`, `text-art/SegmentEditor`, `useSegments`, e os campos de segmento duplicados nos dois stores | `tsc -b` limpo; nenhuma importação órfã; suíte verde | ☑ |

**Critério de saída da fase, cumprido:** `35 passed` na suíte E2E completa, em 1,6 min, sem tocar
em nenhum `.spec.ts`. **818 testes unitários verdes** em 108 arquivos, `tsc -b` e `vite build` limpos.

Arquivos novos em `src/shared/player/`: `timeSource.ts`, `useVideoController.ts`,
`VideoPlayerProvider.tsx`, `PlayerSurface.tsx`, `PlayerTransport.tsx`, `PlayerTimeline.tsx`,
`useVideoShortcuts.ts`, `segmentsSlice.ts`, `VideoWorkbench.tsx`, `index.ts` e `testHarness.tsx`.
Mais `src/shared/utils/normalizeSegments.ts`. Apagados: `VideoPlayer`, `SeekBarWithSegments`,
`useVideoPlayer`, `useFrameStep`, `useReversePlayback`, `useKeyboardFrameStep`, o `SegmentEditor`
do TextArt e `useSegments` — com os testes de cada um.

### Decisões tomadas durante a implementação

| Ponto | Decisão | Motivo |
|---|---|---|
| Assinatura pontual do relógio | Antecipada do T145 para o T133 | Na ordem do plano, a FASE 13 entregaria o relógio de 30–60 Hz em `useState` — mais re-renders da página do que os quatro por segundo do `timeupdate` que ela veio substituir. Uma regressão conhecida deixada de pé entre duas fases (DT-020) |
| Fatia de trechos | Fábrica espalhada em cada store, e não um store global | Um store único faria os trechos vazarem entre as ferramentas mesmo com mídias diferentes, e a gravação automática do TextArt passaria a persistir trechos do Frame Extractor (DT-024) |
| Sobreposição de trechos | Fundida já na lista, não só na exportação | A lista mostrava dois trechos e o arquivo saía com um. `normalizeSegments` virou a regra única, usada pela fatia e pelo `buildTimeline` (DT-024) |
| `updateSegment` | Removido do `textArtStore` | Recebia um índice, e a lista se reordena a cada inserção. Editar é remover e marcar de novo |
| Rascunho do trecho | Movido do `SegmentEditor` para a fatia | Os atalhos `M`, `I` e `O` vivem no registro central de teclado e não alcançam o estado local de um componente |
| Editor de trechos no Frame Extractor | Sempre visível abaixo do vídeo | Leitura literal do T141; o botão "Trechos" passou a revelar só os controles de exportação, no painel lateral |
| `videoCurrentTime` nos formulários de overlay | Virou `getCurrentTime: () => number` | O valor só era lido dentro de manipuladores de clique, para gravar `startAt`. Como prop reativa, obrigaria a página inteira a re-renderizar a cada quadro |
| Modo sem vídeo | `useVideoController({ url: null, fallbackDuration })` | A imagem estática do TextArt (T129a) não tem elemento nenhum, mas tem linha de tempo declarada. Sem isso, o workbench não serviria às duas mídias |
| `seek` adianta o relógio | Escreve na fonte de tempo antes de o quadro chegar | A barra é um `input` controlado; sem o adiantamento o cursor voltaria à posição antiga entre o arrasto e o `requestVideoFrameCallback` |
| Rótulo da barra única | `Posição do vídeo` | Das duas que existiam, era a descritiva; a outra dizia só "Seek" |

> **Nenhum `.spec.ts` precisou mudar.** É o sinal mais forte de que a migração preservou o
> comportamento: 35 testes E2E que atravessam as duas ferramentas — marcar trechos, exportar,
> passo de quadro, "Usar no TextArt" — passaram contra a árvore de componentes inteiramente
> reescrita, com os mesmos seletores. O único ajuste de teste foi no nível unitário, onde os
> casos que exercitavam a marcação dentro do `ClipSection` migraram para os do `VideoWorkbench`
> e do `SegmentEditor`.

---

## FASE 14 — Desempenho da pré-visualização e fechamento

Depois que a exportação deixa de depender da reprodução, a pré-visualização pode ser
otimizada livremente — ela não afeta mais o arquivo gerado.

| ID | Task | Testes | Status |
|---|---|---|---|
| T144 | `useCanvasRenderer` passa a redesenhar por `requestVideoFrameCallback` quando a mídia é vídeo pausado ou em reprodução, em vez de `rAF` incondicional | Vitest: nenhum redesenho com vídeo pausado e sem overlay selecionado (11 casos) | ☑ |
| T145 | ~~Tempo corrente exposto por ref + assinatura pontual~~ — **feito no T133** (ver DT-020). Resta medir o efeito na página: contador de renders estável durante a reprodução, com a pré-visualização do TextArt já otimizada pelo T144 | RTL: contador de renders do `VideoWorkbench` estável durante reprodução (3 casos) | ☑ |
| T146 | Mensagem clara quando `checkExportSupport` recusa a fonte: botão de exportar desabilitado com o motivo (codec não suportado, arquivo ilegível), em vez de falhar no meio da exportação | RTL + Vitest: botão desabilitado e motivo exibido por tipo de recusa (20 casos) | ☑ |
| T147 | Atualizar `README`/`ANALISE-FUNCIONALIDADES.md` com o novo fluxo de exportação e os atalhos consolidados | Revisão manual | ☑ |
| T148 | Medição final: tempo de exportação e cadência para 1080p/30 e 1080p/60, registrados em [DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) (DT-015) | E2E sob demanda (`PERF_E2E=1`): 10 s de 1080p saem em 4,3 s (30 fps) e 5,6 s (60 fps) em MP4/H.264 | ☑ |

**Critério de saída da fase, cumprido:** `35 passed, 2 skipped` na suíte E2E — os dois pulados
são a medição do T148, que só roda com `PERF_E2E=1` — sem tocar em nenhum `.spec.ts`
pré-existente. **852 testes unitários verdes** em 109 arquivos, `tsc -b` e `vite build` limpos.

Arquivos novos: `src/shared/export/useExportSupport.ts`, `README.md`, `e2e/perfFixture.ts` e
`e2e/performance.spec.ts`. Nenhum arquivo apagado — a FASE 14 é a única do ciclo que não remove
código.

### Decisões tomadas durante a implementação

| Ponto | Decisão | Motivo |
|---|---|---|
| Três dependências implícitas do laço de desenho | Declaradas explicitamente: `subscribeImageLoads`, `requestRedraw()` no `mouseup` e um laço só para imagem estática com overlay animado | O `rAF` incondicional cobria de graça a imagem de overlay que carrega tarde, as guias apagadas ao soltar o mouse e a animação sobre imagem. Trocar o laço por eventos sem declará-las deixaria três quadros desatualizados na tela (DT-025) |
| Progresso da exportação como fonte de redesenho | Ignorado: só a mudança de `status` invalida | O progresso muda dezenas de vezes por exportação e não altera um pixel do que é desenhado |
| Medir renders do `VideoWorkbench` | Contando as chamadas ao `segmentsStore` que ele faz | Um contador dentro do componente exigiria instrumentá-lo para o teste; envolvê-lo num contador externo mediria o pai, não ele. Elementos passados como prop sofrem *bailout* por identidade referencial e também não serviriam |
| Bloqueio durante a verificação de suporte | O botão **não** é desabilitado enquanto `checkExportSupport` corre | Trocaria uma recusa rara por uma espera em todo carregamento. Um clique que chegue antes da resposta cai no caminho de sempre, com a mensagem tipada de `describeExportError` |
| GIF sob fonte recusada | Continua habilitado | Ele desenha o `<video>` no canvas e não passa por WebCodecs. A recusa é do decodificador, não do GIF |
| Fixtures 1080p | Fora do `global-setup`, geradas sob demanda e guardadas em disco | Codificar 900 quadros de 1080p custa minutos, e a suíte padrão não precisa deles. Mesmo padrão do projeto `chrome` já existente no [playwright.config.ts](playwright.config.ts) |
| Padrão desenhado na fixture de desempenho | Grade de 24×14 células com cor derivada de (quadro, célula), mais uma faixa em movimento | Um vídeo de cor sólida comprime a quase nada e decodifica quase de graça: medir a exportação contra ele mediria o próprio nada |
| Análise do clipe de 1080p | `readClipTimestamps`, sem amostrar pixel | `analyzeClipBuffer` faz um `getImageData` por região em cada quadro — barato em 320×180, e nos 600 quadros de 1080p a análise passaria a demorar mais que a exportação medida |
| Critério "mais rápido que o tempo real" | Cobrado só na saída MP4/H.264; nas demais, o número é registrado e vale um teto de 5× | Em VP9 por software o pipeline fica em 0,6× a 30 fps, e Chrome instalado dá o mesmo número do Chromium do Playwright — o gargalo é o codec, não o navegador. Asserção sem essa distinção mediria a GPU da máquina (DT-015) |
| Tolerância de cadência na medição | 2 ms, contra 1 ms nos T108–T114 | O WebM guarda timestamps em milissegundos inteiros e 1/30 s são 33,333 ms: a alternância 33/34 é o contêiner arredondando. Em MP4 o mesmo trecho mede 0,00 ms. As fixtures a 25 fps escondiam o efeito, porque 40 ms é inteiro |
| `README` inexistente no T147 | Criado do zero; o `ANALISE-FUNCIONALIDADES.md` ficou como está | Ele é o retrato dos três HTMLs de origem — atualizá-lo com o fluxo novo destruiria o que ele registra. Ganhou só um aviso no topo e uma tabela final ligando cada recomendação ao que aconteceu com ela |
| Verificação de suporte sob `StrictMode` | Deduplicada por arquivo dentro do hook | Em desenvolvimento o efeito monta, desmonta e monta de novo: sem isso, dois `Input` do mediabunny liam o mesmo arquivo ao mesmo tempo. Trabalho dobrado, e uma corrida sobre a mesma fonte |
| Porta do servidor sob teste | Configurável por `E2E_PORT`, com 5173 como padrão | `reuseExistingServer` adota o que já estiver escutando. Com o dev server de **outro** projeto na 5173, a suíte inteira roda contra o app errado e falha sem dizer por quê — foi o que aconteceu aqui |

> **A guarda do T146 pegou dois erros antes de qualquer usuário — e um deles era meu.**
> Ao ligá-la, o T129 passou a falhar: o `ExportControls` mandava a **imagem** PNG do TextArt
> para um verificador que só sabe abrir vídeo, e a guarda recusava justamente a exportação que
> deveria liberar. A correção é uma linha (`useExportSupport(isVideo ? file : null)`), mas o
> caso vale o registro: uma guarda mal ligada não falha aberta, falha fechada — ela bloqueia o
> caminho bom em silêncio, e só um teste de ponta a ponta mostra isso. Os dois casos viraram
> teste unitário no `ExportControls`.

---

## FASE 15 — Ajustes de interface

Pedidos de uso, depois do ciclo fechado: conferir o corte **antes** de exportar, não ter de abrir
um painel para chegar aos controles de exportação, escolher a resolução de saída também no
TextArt e dar mais largura à mídia na tela — com os controles perto dela, e não no rodapé da
janela.

| ID | Task | Testes | Status |
|---|---|---|---|
| T151 | Cada trecho da lista mostra a duração (`início → fim (Duração: MM:SS.mmm)`) e ganha um botão que reproduz só aquele trecho, parando sozinho no fim | Vitest: `useSegmentPlayback` (8 casos) + `SegmentEditor` (3) + `VideoWorkbench` (2); E2E: toca 0,5 s → 1 s e para antes do fim do vídeo | ☑ |
| T152 | Painel de exportação do Frame Extractor desce do painel lateral para baixo da lista de trechos, sempre visível; o botão "Trechos" que o escondia deixa de existir | RTL: trechos e exportação presentes sem abrir nada, e o botão some | ☑ |
| T153 | Exportação do TextArt oferece resolução de saída (Original/480p/720p/1080p), com os overlays escalados para o novo tamanho e o bitrate acompanhando | Vitest: escala do compositor (3 casos) + `ExportControls` (3); E2E: 480p sai 854×480 com o overlay no lugar | ☑ |
| T154 | Painel central do workspace passa de 8 para 9 colunas | RTL: `col-xl-9` no centro e `col-xl-3` no painel | ☑ |
| T155 | Canvas do TextArt ocupa a largura da coluna e a superfície para de esticar — os controles voltam para junto do player | Vitest: `canvasDisplayStyle` (6 casos); RTL: superfície sem `flex-grow-1` | ☑ |
| T156 | As duas colunas do workspace rolam por conta própria, em vez de o centro cortar o que não cabe | RTL: `overflow-auto` nas duas | ☑ |
| T165 | Extração automática cobre só os trechos marcados; sem trecho, o vídeo inteiro | Vitest: `extractionTimes` (9 casos) + `useAutoExtraction` (2); E2E: trecho de 0 a 0,5 s numa fixture de 2 s não captura nada além dele | ☑ |
| T166 | Botão X em cada miniatura para remover o frame da lista | RTL: `FrameItem` (2 casos), `FrameGrid` (2), store (1); E2E: capturar → X → grade vazia | ☑ |

Arquivo novo: `src/shared/player/useSegmentPlayback.ts`; `recommendedBitrate` mudou de
`features/frame-extractor/utils` para `shared/utils` — as duas ferramentas passam a usá-lo.
Decisões em [DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) (DT-028, DT-029, DT-030).

### Decisões tomadas durante a implementação

| Ponto | Decisão | Motivo |
|---|---|---|
| Parada no fim do trecho | Assinatura do `TimeSource` do controlador — o mesmo `requestVideoFrameCallback` da barra | Um `setTimeout` sobre a duração erraria por tudo que a reprodução real faz: buffer, quadro atrasado, velocidade. E a assinatura só existe **enquanto toca**, então o custo medido pelo T145 continua zero |
| Identidade do trecho em reprodução | Guardada por valor (`{start, end}`), não por índice | A lista é renormalizada a cada inserção (DT-024): um índice guardado passaria a apontar para outro trecho. Por valor, um trecho fundido simplesmente deixa de casar com qualquer linha |
| Detectar "pausou por fora" | `isPlaying` **mais** uma marca de "já começou a tocar" | `isPlaying` ainda é `false` no instante do clique: o evento `play` chega alguns milissegundos depois. Sem a marca, a reprodução se cancelaria antes de começar |
| Posição do rodapé | Fora da caixa rolante dos trechos, não dentro dela | A caixa tem altura máxima e a lista cresce sem limite. Dentro dela, "sempre visível" duraria até o quarto trecho marcado |
| Altura do vídeo no Frame Extractor | 45vh → 35vh | O painel de exportação passou a ocupar espaço vertical no centro. Sem ceder altura, a coluna central (`overflow: hidden`) cortaria a grade de quadros a zero — e, em tela curta, os próprios controles de exportação |
| Botão de reproduzir na imagem estática do TextArt | Não aparece: `playback` é prop opcional do `SegmentEditor` | Ela tem linha de tempo e trechos (T129a), mas não tem vídeo para tocar. Um botão que não faz nada é pior que botão nenhum |
| Escala dos overlays na resolução escolhida | `ctx.scale` em volta do desenho dos overlays, e não campo a campo | `fontSize`, `strokeWidth` e o deslocamento de sombra são todos em pixels do canvas de edição. Escalando a transformação, todos acompanham juntos e não há lista de campos a manter sincronizada (DT-029) |
| Fundo dentro ou fora da escala | Fora: só os overlays são escalados | O quadro da fonte já é desenhado nas dimensões da saída. Escalá-lo de novo o encolheria dentro do próprio canvas |
| `designSize` ausente no compositor | Assume que a saída **é** o espaço de edição | Mantém o comportamento anterior intacto: a mudança é aditiva, e o Frame Extractor (que não tem overlays) não precisa saber que ela existe |
| Fixture vazia do `MediaRecorder` (D15) | Regravar até 3 vezes e falhar com mensagem própria, em vez de escrever 0 byte | O gravador é a única parte do setup que depende de tempo real. Escrever o arquivo vazio empurra a falha para o teste, que a relata como se fosse do código sob teste |
| Duração do trecho no T151 | 1,5 s, e não 0,5 s | A asserção de "está tocando" precisa caber na janela de reprodução: com quatro workers disputando CPU, meio segundo acaba antes de a asserção rodar |
| Como o canvas cresce | `width: min(100%, calc(altura-máx × proporção))` com `height: auto` | `object-fit: contain` deixaria tarja dentro da caixa do elemento, e o mapeamento de ponteiro do `useCanvasInteraction` erraria pelo tamanho dela — arrastar overlay quebraria (DT-031) |
| Piso de altura da grade de quadros | `minHeight: 220`, não 0 | Um elemento espremido a zero com `overflow-auto` não tem o que rolar: ele some. Com piso, ele transborda e quem rola é a coluna |
| Repartição dos quadros entre os trechos | `count` é o **total**, repartido na proporção da duração de cada trecho | É a mesma leitura que a exportação faz (DT-017): a linha de tempo é a concatenação dos trechos. "10 quadros" com dois trechos marcados dá 10 quadros, não 20 — e o trecho três vezes maior leva três vezes mais |
| Significado de `Início %` / `Fim %` com trechos | Passam a valer sobre o tempo **marcado**, não sobre o arquivo | "Dos 20% aos 80%" quer dizer do que será extraído. Sobre o arquivo, as duas porcentagens poderiam cair inteiras num buraco entre trechos e não extrair nada |
| Quem lê os trechos na extração | `getState()` no momento da extração, não por seletor | O hook não precisa re-renderizar a cada trecho marcado para enxergar a lista atual. Quem assina por seletor é só o aviso na tela |
| Posição do X na miniatura | Fora do botão da miniatura, no canto superior direito | Botão dentro de botão não é HTML válido, e o clique no X não pode também selecionar o frame que vai sumir |

---

## FASE 16 — Recorte espacial na exportação de trechos ☐ *planejada*

Hoje o trecho exportado é sempre o quadro inteiro. A ideia é marcar também **um retângulo**:
sai só aquela região, pelo tempo dos trechos já marcados.

O que já existe hoje é o recorte de **um quadro só**, e sem código nenhum: Frame Extractor →
capturar frame → **Enviar para CropLab** → arrastar o retângulo → baixar. É por isso que o
CropLab aceita apenas `image/*`. O que falta é o recorte valer para o **vídeo**.

**O núcleo já aceita.** O `exportClip` recebe `outputSize` (resolução exata da saída) e
`composer` (quem desenha cada quadro decodificado no canvas de saída) — juntos, são exatamente um
recorte. Nada disto toca o decodificador, o áudio, os timestamps ou a emenda entre trechos; e
recortar é menos pixel para codificar, então tende a ser mais **rápido** que a exportação normal.

O detalhe que decide a implementação: `DrawableFrame.draw(ctx, dx, dy, dw, dh)` expõe só o
destino — não tem retângulo de origem, ao contrário do `drawImage` de 9 argumentos que o CropLab
usa com imagem. O contorno é desenhar o quadro **inteiro** deslocado para as coordenadas negativas
do canto do recorte: o que cai fora do canvas é descartado pelo próprio canvas. O mesmo
deslocamento escala junto quando se quer recortar **e** redimensionar (`−sx·k, −sy·k` com
`W·k, H·k`).

| ID | Task | Testes | Status |
|---|---|---|---|
| T157 | `cropComposer` em `shared/export`: recebe o retângulo normalizado e desenha o quadro deslocado, descartando o resto | Vitest com `ctx` falso, no molde de `overlayComposer.test.ts`: deslocamento correto, recorte + escala juntos, retângulo cheio equivalente ao `passthroughComposer` | ☐ |
| T158 | Dimensões pares sem deslocar o recorte: `evenDimension` na saída **e** ajuste do retângulo de origem | Vitest: retângulo ímpar em qualquer borda continua enquadrando a mesma região, sem meio pixel de desvio | ☐ |
| T159 | Fatia de seleção (`createCropSelectionSlice`) nos moldes do `segmentsSlice` (T139), para cada ferramenta ter a sua sem compartilhar estado | Vitest: normalização, limites 0–1, modo quadrado; o `cropStore` do CropLab passa a espalhar a fatia sem mudar de comportamento | ☐ |
| T160 | Hooks de seleção (`useCropSelection`, `useResizeHandles`, `useCropNudge`, `useTouchCrop`) e o `CropCanvas` movidos para `shared/` | Refactor puro: os testes existentes do CropLab seguem verdes sem alteração | ☐ |
| T161 | Retângulo desenhado sobre o player do Frame Extractor, com arrastar, redimensionar e limpar `[canvas]` | Vitest nos hooks + E2E do resultado visual | ☐ |
| T162 | Ligar na exportação: `outputSize` vem do recorte, `composer` é o `cropComposer`, bitrate recomendado recalculado para a área nova | RTL: o recorte marcado chega ao núcleo em `outputSize` e o bitrate acompanha | ☐ |
| T163 | Decidir e implementar o comportamento do GIF com recorte marcado `[e2e]` | E2E: ou o GIF sai recortado, ou o botão explica por que não | ☐ |
| T164 | `README` e `DECISOES-TECNICAS.md` com o recorte e seus limites | Revisão manual | ☐ |

**Dependências novas: nenhuma.** Tudo sai do que já está no `package.json`.

### Decisões a tomar antes de começar

| Ponto | Proposta | Motivo |
|---|---|---|
| Retângulo fixo ou variável no tempo | **Fixo** para o trecho todo | Acompanhar um objeto que se move, ou mudar o enquadramento no meio, é a diferença entre uma fase e outro projeto. Nada impede acrescentar depois: o retângulo já entra normalizado |
| Onde mora a interface | **Frame Extractor**, como mais um controle do painel de exportação | O player e os trechos já estão ali, e o recorte é só mais uma dimensão da saída. Ensinar o CropLab a aceitar vídeo duplicaria player, trechos e exportação num lugar que hoje não tem nada disso |
| Coordenadas do retângulo | **Normalizadas (0–1)**, como o `cropStore` já faz | Independem da resolução: o mesmo retângulo vale para a pré-visualização e para a exportação, e sobrevive a trocar 1080p por 720p |
| Ordem entre recorte e resolução de saída | Recorta **e depois** escala, numa passada só de `draw` | Duas passadas custariam um canvas intermediário por quadro. Os dois cabem no mesmo deslocamento negativo |
| TextArt | **Fora do escopo** | Lá o recorte teria de compor com os overlays, que vivem no espaço do canvas de edição (DT-029) — é uma segunda escala sobre a primeira, e merece decisão própria |
| Bitrate | Recalculado pela área do recorte | Manter 5 Mbps num recorte de um quarto da tela desperdiça arquivo. O `recommendedBitrate` já está em `shared/utils` desde a FASE 15 |

### Critérios de aceite da fase

1. Trecho exportado com recorte tem exatamente as dimensões do retângulo (pares), e o conteúdo é
   o da região marcada — verificável pelos blocos de índice da fixture CFR: recortar a região que
   os contém mantém `checkAllFramesReadable` verde; recortar fora dela os torna ilegíveis, e é
   essa diferença que prova que a região certa foi levada.
2. Cadência, duração declarada e corte no quadro continuam nos mesmos limites dos T108–T114 — o
   recorte não pode mexer em nada de tempo.
3. Áudio inalterado: recortar a imagem não toca na faixa de áudio.
4. Sem retângulo marcado, o arquivo gerado é **byte a byte** o mesmo de hoje.
5. `vitest run`, `playwright test` e `tsc -b` verdes.

---

## Resumo de contagem

| Fase | Tasks |
|---|---|
| 10 — Rede de segurança de testes | T104–T114, com T111b (12) ✅ |
| 11 — Núcleo de exportação offline | T115–T124 (10) ✅ |
| 12 — Integração nas ferramentas | T125–T132, com T129a a T129c (11) ✅ |
| 13 — Player unificado | T133–T143 (11) ✅ |
| 14 — Pré-visualização e fechamento | T144–T148 (5) ✅ |
| 15 — Ajustes de interface | T151–T156, T165–T166 (8) ✅ |
| 16 — Recorte espacial na exportação | T157–T164 (8) ☐ planejada |
| **Total** | **57 implementadas + 8 planejadas** |

---

## Ordem de desenvolvimento

```
FASE 10  (obrigatória primeiro — define o "Red" de tudo)
  → FASE 11 (núcleo offline, isolado, sem tocar na interface)
  → FASE 12 (integração; T108–T114 viram verdes aqui)
  → FASE 13 (player unificado)
  → FASE 14 (desempenho e documentação)
  → FASE 15 (ajustes de interface, já a partir do uso real)
  → FASE 16 (recorte espacial — planejada)
```

As FASES 11 e 13 são independentes entre si e podem ser feitas em paralelo por pessoas
diferentes: a 11 não toca em componentes, a 13 não toca no pipeline de exportação. A
FASE 12 depende das duas e é o ponto de encontro.

Dentro da FASE 16 vale a mesma divisão: **T157–T158** são o núcleo (nenhum componente
envolvido) e **T159–T161**, a interface (nenhuma linha de exportação). O ponto de encontro é o
T162, e só ele depende dos dois lados.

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
