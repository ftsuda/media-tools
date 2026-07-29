# Decisões Técnicas

Registro das decisões tomadas durante o desenvolvimento do app unificado de ferramentas de mídia.
Cada entrada documenta o contexto, as alternativas consideradas e o motivo da escolha.

As decisões DT-001 a DT-014, do primeiro ciclo (migração dos HTMLs standalone para o app React),
estão arquivadas em [DECISOES-TECNICAS_OLD01.md](DECISOES-TECNICAS_OLD01.md). Este arquivo
começa em DT-015 e cobre o ciclo de correção da exportação de trechos e unificação do player,
planejado em [TASKS.md](TASKS.md).

---

## DT-015 — Exportação offline com WebCodecs no lugar de gravação em tempo real

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

Salvar um trecho de vídeo — tanto em `useClipRecorder` (Frame Extractor) quanto em
`useMediaRecorder` (TextArt) — funcionava reproduzindo o vídeo e capturando o resultado com
`MediaRecorder`. O arquivo gerado apresentava engasgos, quadros congelados nas emendas entre
segmentos e travamento ao buscar no player.

O levantamento identificou doze defeitos (D01–D12, tabelados em [TASKS.md](TASKS.md)). Sete
deles são consequência direta do modelo de captura em tempo real, não erros pontuais:

- a taxa de captura é fixa em `captureStream(30)`, independente do fps real da fonte;
- o desenho roda em `requestAnimationFrame`, desacoplado dos quadros que o decodificador entrega;
- o fim de cada segmento é detectado por `timeupdate`, que o Chrome dispara a cada ~250 ms;
- a emenda entre segmentos usa `mr.pause()` / `mr.resume()`, que abre um buraco de timestamp;
- qualquer travada da interface durante a gravação entra no arquivo;
- com a aba em segundo plano o `rAF` é suspenso e o vídeo congela enquanto o áudio corre;
- o contêiner produzido pelo `MediaRecorder` sai sem duração declarada e sem índice de cues.

Havia ainda um acúmulo de contornos empíricos: aquecimento de encoder com `setTimeout` de 4 s,
guarda de `blob.size < 2048` para detectar gravação vazia, piso de altura de 240 px porque
canvas pequeno fora do DOM não entregava quadros, e escolha de Matroska+H.264 porque o encoder
VP9 por hardware do Chrome 150 falhava. Todos eles existem para compensar o modelo de captura.

### Alternativas avaliadas

| Opção | Prós | Contras |
|---|---|---|
| Corrigir o caminho `MediaRecorder` | Menor esforço; reaproveita o código existente | Resolve 6 dos 12 defeitos. Jank da interface, aba em segundo plano e contêiner sem duração são inerentes ao modelo. Mantém todos os contornos empíricos |
| Offline com `MediaRecorder` como fallback | Rede de segurança para fontes que o `VideoDecoder` recuse | Dois caminhos para manter e testar; os contornos empíricos sobrevivem no ramo secundário |
| **Exportação offline com WebCodecs, caminho único** | Elimina 10 dos 12 defeitos por construção e torna os outros 2 irrelevantes. Corte exato no quadro, fps constante, duração e índice corretos. Roda mais rápido que o tempo real. Apaga todos os contornos | Re-codifica o vídeo. Reescrita dos dois hooks de gravação. Exige gerenciar `VideoSample.close()` |
| `ffmpeg.wasm` | Controle total de codecs e filtros | Baixa ~30 MB em runtime; muito mais lento que WebCodecs; dependência nova |

### Decisão

**Exportação offline com WebCodecs como caminho único.** Os dois hooks de `MediaRecorder`
são apagados (ver DT-021).

O exportador lê o arquivo original, decodifica os quadros de cada segmento em ordem de
apresentação, compõe cada quadro no canvas de saída e codifica com timestamps explícitos.
Não há reprodução envolvida: a interface pode travar, o usuário pode trocar de aba, e o
arquivo sai idêntico.

Sobre a perda de qualidade da re-codificação: o caminho antigo também re-codificava. O
`MediaRecorder` produzia H.264 em tempo real (com quadros perdidos), e `convertToMp4` apenas
remuxava esse H.264 já degradado. Uma geração limpa a partir da fonte é melhor, não pior.

Requisito de instalação: **nenhum**. `VideoDecoder`/`VideoEncoder` são nativos do Chrome/Edge
desde a v94 e `mediabunny` já era dependência do projeto.

### Medido na FASE 14 (T148)

Fonte de 10 s em 1920×1080, trecho de 0 a 10 s, saída na mesma resolução. Medido do clique em
"Exportar trecho" até o download, com um worker só. Máquina: Windows 11, medição em
[e2e/performance.spec.ts](e2e/performance.spec.ts).

| Saída | Navegador | 1080p/30 | 1080p/60 | Desvio de cadência |
|---|---|---|---|---|
| **MP4 / H.264** (padrão da interface) | Chrome instalado | **4,3 s → 2,32× o tempo real** | **5,6 s → 1,77×** | **0,00 ms** |
| WebM / VP9 | Chrome instalado | 16,2 s → 0,62× | 29,0 s → 0,34× | 1,00 ms |
| WebM / VP9 | Chromium do Playwright | 16,3 s → 0,61× | 30,0 s → 0,33× | 1,00 ms |

**A promessa se confirma no caminho do produto, e só nele.** Em MP4/H.264 — o formato que a
interface oferece primeiro, e o que tem codificador por hardware em praticamente qualquer
máquina — 10 s de 1080p saem em 4,3 s. Em VP9 o mesmo pipeline fica **mais lento** que o tempo
real: nesta máquina não há codificador VP9 por hardware, e Chrome instalado e Chromium do
Playwright dão o mesmo número, o que confirma que o gargalo é o codec por software, não o
navegador.

Isso não reabre a comparação com o `MediaRecorder`: aquele caminho estava **preso** ao tempo
real por construção — nunca poderia passar de 1×, e a 1080p descartaria quadros para
acompanhar. O que a medição delimita é até onde vale dizer "mais rápido que o tempo real": vale
com codificador acelerado, e é uma afirmação sobre a máquina tanto quanto sobre o código. Por
isso o teste só **cobra** o critério no caminho MP4; nos demais ele registra o número e aplica
um teto de 5× o tempo real, que pega uma regressão de ordem de grandeza sem medir a GPU.

**Sobre o desvio de 1 ms em WebM.** Não é jitter do pipeline: o Matroska guarda timestamps em
milissegundos inteiros, e 1/30 s são 33,333 ms — a saída alterna 33 e 34 ms. O MP4, com
timescale mais fina, mede 0,00 ms de desvio. As fixtures dos T108–T114 têm 25 fps, cujos 40 ms
exatos escondem o efeito; foi a medição a 30 e 60 fps que o revelou. O critério de aceite nº 2
do ciclo (desvio ≤ 1 ms) continua válido, com a ressalva de que em WebM o piso é a resolução do
contêiner.

---

## DT-016 — `mediabunny` como camada de demux e mux

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

WebCodecs decodifica e codifica quadros, mas não lê nem escreve contêineres. Para a
exportação offline é preciso demuxar o arquivo de entrada (MP4/WebM/MKV → pacotes) e muxar
a saída (quadros codificados → MP4/WebM com duração e índice).

### Alternativas avaliadas

| Opção | Prós | Contras |
|---|---|---|
| **`mediabunny`** | Já é dependência do projeto — foi introduzida para a conversão pós-gravação em `convertToMp4`, que este ciclo elimina, e passa a ocupar o centro do pipeline. Cobre os dois lados: `Input`/`VideoSampleSink`/`AudioBufferSink` para ler, `Output`/`CanvasSource`/`AudioBufferSource` para escrever. `samples(início, fim)` faz pré-decodificação e resolve o keyframe anterior sozinho | Biblioteca única no caminho crítico |
| `mp4box.js` + `webm-muxer` | Bibliotecas menores e mais focadas | Duas dependências novas; demux e mux com APIs distintas; gestão manual de keyframes |
| Demux/mux próprio | Sem dependências | Escrever parser de MP4 e Matroska é trabalho desproporcional |

### Decisão

**`mediabunny`.** A API confirmada em `node_modules/mediabunny/dist/modules/src/`:

- leitura: `Input` + `BlobSource`, `VideoSampleSink.samples(inicio, fim)` (gerador assíncrono
  em ordem de apresentação), `AudioBufferSink`;
- escrita: `Output` + `Mp4OutputFormat`, `CanvasSource.add(timestamp, duration)`,
  `AudioBufferSource`, `BufferTarget`.

`CanvasSource.add` aceita timestamp e duração explícitos — é exatamente o que permite
reescrever a linha de tempo da saída (DT-017). `samples(início, fim)` recua sozinha até o
keyframe anterior ao `início`, o que dispensa a lógica de seek que hoje existe nos gravadores.

---

## DT-017 — Timestamps reescritos e contínuos entre segmentos

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

No caminho antigo, o salto entre dois segmentos era feito por seek no elemento `<video>` com
`mr.pause()` antes e `mr.resume()` depois. O `MediaRecorder` registra o tempo de parede: o
intervalo em que ficou pausado vira um quadro de duração longa no contêiner, e o player exibe
esse quadro congelado — o defeito D01, o mais visível de todos.

### Decisão

O exportador mantém **dois relógios separados**:

- `tFonte` — posição no arquivo de entrada, usada para decodificar e para avaliar animações
  de overlay (o TextArt hoje usa `performance.now()` quando não há vídeo, o que desalinha a
  animação da saída);
- `tSaída` — contador que avança `1/fps` a cada quadro escrito, **sem interrupção entre
  segmentos**.

`CanvasSource.add(tSaída, 1/fps)` recebe sempre o relógio de saída. A emenda deixa de existir
no arquivo: os quadros do segmento 2 continuam a numeração dos do segmento 1. Como efeito
colateral, a duração declarada passa a ser exatamente a soma dos segmentos (D07) e o corte é
exato no quadro, sem depender da granularidade de `timeupdate` (D02).

A ordenação, fusão de sobreposições e limitação à duração ficam em `buildTimeline`
(T116), função pura e testável sem WebCodecs — hoje essa validação não existe em lugar
nenhum (D10).

### O trecho é a única fonte da duração

A regra vale igualmente quando não há vídeo. O TextArt permite animar overlays sobre uma
**imagem estática**, e nesse caso o relógio da animação hoje é `performance.now()/1000`
([useCanvasRenderer.ts:287](src/features/text-art/hooks/useCanvasRenderer.ts#L287)): a
pré-visualização anima em laço contínuo desde que a página carregou, sem começo nem fim
definidos. Como as animações de overlay são declaradas em tempos absolutos (`timeStart` /
`timeEnd`, em `resolveAnimation`), não havia como saber que intervalo exportar.

Ao escrever os testes da FASE 10 apareceu um detalhe que esta decisão pressupunha resolvido:
a animação **não tem interface**. `AnimationEditor` existe, mas não é renderizado em lugar
nenhum e guarda o estado apenas localmente, sem escrever no store; `TextOverlayForm` não expõe
esses campos. O comportamento descrito aqui depende de o usuário conseguir declarar a animação,
o que vira a T129c.

**A duração da saída vem sempre dos instantes inicial e final do trecho marcado.** Com
vídeo, o exportador decodifica a fonte nesse intervalo; com imagem estática, gera
`(fim − início) × fps` quadros da mesma imagem, avançando `tFonte` normalmente — as
animações são avaliadas contra esse relógio, exatamente como no caso com vídeo. Não é
preciso criar campo novo de duração: o editor de trechos, que hoje só aparece para vídeo,
passa a valer para imagem também (T129a).

Consequência desejada: a pré-visualização adota o mesmo relógio (T129b), e o que se vê na
tela passa a ser o que sai no arquivo — hoje as duas coisas divergem por construção.

---

## DT-018 — Player unificado por contexto React

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

Frame Extractor e TextArt usam o mesmo `VideoPlayer`, mas cada um reconstrói ao redor dele a
mesma infraestrutura: efeito próprio de rastreio de `currentTime`/`duration`
(`ClipSection.tsx:48-67` e `TextArtPage.tsx:66-85`, ambos duplicando o que
`useVideoPlayer.ts:27-50` já faz), barra de segmentos própria, editor de trechos envolvido
por um wrapper, segmentos em stores separados e um hook de gravação quase idêntico ao do
outro. O fps detectado por `useFpsDetection` fica preso dentro do `VideoPlayer` e não chega a
quem precisa dele — gravador, passo de quadro e exportação de GIF.

O sintoma prático dessa dispersão é o defeito D08: as setas ← → e o botão de reverso
continuam ativos durante a gravação, e uma tecla acidental pausa o vídeo e congela o arquivo.
Não há um lugar único onde inibir isso.

### Alternativas avaliadas

| Opção | Prós | Contras |
|---|---|---|
| Manter `VideoPlayer` e passar mais props | Mudança pequena | O `videoRef` continua sendo repassado manualmente para 4 consumidores; cada um reanexa listeners |
| **Contexto `VideoPlayerProvider` + composição `VideoWorkbench`** | Um dono do elemento; consumidores leem estado sem prop drilling; ponto único para inibir atalhos durante exportação | Exige migrar as duas páginas de uma vez |
| Store Zustand global para o player | Mesma vantagem do contexto | Estado de um elemento DOM efêmero em store global; duas instâncias de player passariam a conflitar |

### Decisão

**Contexto.** `useVideoController` é o dono do elemento e concentra o que hoje está espalhado
por `useVideoPlayer`, `useFrameStep`, `useReversePlayback` e `useFpsDetection`.
`VideoPlayerProvider` publica o controlador; `PlayerSurface`, `PlayerTransport`,
`PlayerTimeline`, o editor de trechos e o exportador consomem dele.

A diferença entre as duas ferramentas vira configuração, não código: o Frame Extractor usa
`surface="video"`, o TextArt usa `surface="canvas"` (o `<video>` fica oculto atrás do canvas
de overlays, como já acontece hoje via `hideVideo`).

---

## DT-019 — Barra de busca única com os segmentos desenhados

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

As duas ferramentas exibem hoje **duas** barras de busca para o mesmo vídeo: o `<input
type="range">` interno do `VideoPlayer` (`VideoPlayer.tsx:47`) e o `SeekBarWithSegments`
(`SeekBarWithSegments.tsx:40`). Ambas estão marcadas com `data-video-seek`, o atributo que
`useKeyboardFrameStep` usa para decidir que as setas devem dar passo de quadro em vez do
ajuste nativo do range. O resultado é redundante na tela e ambíguo no teclado.

### Decisão

**Uma barra só**, `PlayerTimeline`, que combina as duas responsabilidades: posição corrente e
marcação visual dos segmentos. `SeekBarWithSegments` e o `<input>` interno do `VideoPlayer`
são removidos em T143.

O `step` da barra passa a ser `1/fps` do fps efetivo do controlador, não mais um `0.01` fixo
de um lado e `1/fps` do outro.

---

## DT-020 — `requestVideoFrameCallback` como relógio do player

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

O tempo corrente exibido e usado para marcar trechos vem de `timeupdate`, que o Chrome dispara
a cada ~250 ms. Isso tem duas consequências: marcar o início de um trecho com `M` grava um
tempo que pode estar até 250 ms atrás da imagem na tela, e cada disparo causa `setState` e
re-render da página inteira (D05) — quatro vezes por segundo durante toda a reprodução.

`requestVideoFrameCallback` entrega o `mediaTime` exato de cada quadro apresentado. Já é usado
no projeto em `useFpsDetection`, então a API não é novidade aqui. Como o alvo é Chrome/Edge, a
disponibilidade está garantida — não há caminho alternativo por `timeupdate`, que é
justamente a fonte de imprecisão que se quer eliminar.

### Decisão

`useVideoController` usa `requestVideoFrameCallback` como relógio. O valor é mantido em ref e
publicado por assinatura pontual, de modo que só os componentes que exibem o tempo re-renderizam
— não a página inteira.

### Executado na FASE 13

O plano previa o relógio no T133 e a assinatura pontual só no T145 (FASE 14). Feito nessa ordem,
a FASE 13 entregaria o relógio novo com `useState`: 30 a 60 re-renders por segundo da página
inteira, contra os quatro por segundo do `timeupdate` que ela veio substituir — uma regressão
conhecida, deixada de pé entre uma fase e outra. A assinatura foi antecipada para o T133.

O valor mora em `timeSource.ts`, fora do React, com três operações: `get()` para quem lê dentro
de um manipulador de evento e não precisa re-renderizar nada, `subscribe()` para
`useSyncExternalStore`, e `set()` para o relógio. Os leitores se dividem assim:

| Quem | Como lê | Re-renderiza |
|---|---|---|
| Relógio do transporte, barra de busca | `usePlayerTime()` | só o próprio componente |
| Editor de trechos ("marcar início"), formulários de overlay (`startAt`) | `time.get()` no clique | nunca |

O que sobrava para a FASE 14 era a pré-visualização do TextArt, que ainda redesenhava em
`requestAnimationFrame` incondicional — resolvido no T144, e registrado em DT-025.

### Medido na FASE 14

O T145 fechou a conta: **60 quadros de relógio não produzem nenhum re-render do
`VideoWorkbench`**. O que re-renderiza é só o `<span>` do relógio e o `<input>` da barra, cada um
assinando por conta própria; marcar um trecho, aí sim, re-renderiza — porque a lista mudou de
verdade.

**`seek` adianta o relógio em vez de esperar o quadro.** O `requestVideoFrameCallback` só chega
alguns milissegundos depois da busca, e a barra é um `input` controlado: sem o adiantamento, o
cursor voltaria à posição antiga entre o arrasto e a chegada do quadro. O valor adiantado é o
mesmo que o elemento vai reportar — não é um segundo relógio.

---

## DT-021 — Sem fallback: o caminho `MediaRecorder` é apagado

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

A exportação offline depende de o `VideoDecoder` aceitar o codec da fonte. No Chrome isso
cobre H.264, HEVC, VP8, VP9 e AV1 — praticamente tudo que o elemento `<video>` também toca.
Ainda assim existe a possibilidade de um arquivo que o `<video>` reproduz e o `VideoDecoder`
recusa, e a pergunta era se valia manter o caminho antigo como rede de segurança.

O argumento contra: o valor de trocar o pipeline não está só em corrigir os doze defeitos —
está em poder **apagar** o que existe para compensá-los. Manter o fallback preserva no
repositório o aquecimento de encoder com `setTimeout` de 4 s, o guarda de `blob.size < 2048`,
o piso de altura de 240 px, a escolha de contêiner por tentativa e erro documentada em
`recorderMime.ts` e a conversão pós-gravação de `convertToMp4`. Todo esse código continuaria
sendo mantido, testado e lido — para um ramo que, no navegador-alvo, quase nunca executa. E um
caminho secundário raramente exercitado apodrece: quando finalmente fosse acionado,
provavelmente já estaria quebrado.

### Decisão

**Caminho único.** `useClipRecorder`, `useMediaRecorder`, `recorderMime` e `convertToMp4` são
apagados em T126, junto com os testes que os cobrem.

A recusa de uma fonte deixa de ser um caso de degradação e passa a ser um caso de erro
explícito: `checkExportSupport(file)` (T123) roda **antes** de habilitar o botão de exportar
e, quando recusa, desabilita o botão com o motivo exato (T146). O usuário descobre o problema
no momento de carregar o arquivo, não no meio de uma exportação.

Se a recusa se mostrar frequente na prática — algo que a escolha de Chrome/Edge como alvo
torna improvável — a resposta correta será acrescentar o codec faltante à configuração do
decodificador, não ressuscitar a captura em tempo real.

### Executado na FASE 12

Os quatro arquivos foram apagados, e com eles o aquecimento de codificador, o guarda de
`blob.size < 2048`, o piso de 240 px, a escolha de contêiner por tentativa e erro e a conversão
pós-gravação. `grep -r "MediaRecorder" src/` não retorna nada. O tipo `RecordingState` também
saiu: não existe mais gravação a ter estado, e o que restou é o `exportStore` (T132).

O `checkExportSupport` está pronto e testado, mas ainda **não** está ligado à interface — isso
é o T146, na FASE 14. Até lá, uma fonte recusada falha durante a exportação, com a mensagem
tipada que `describeExportError` produz, em vez de falhar antes de começar.

### Ligado na FASE 14

O T146 fechou a promessa. `useExportSupport(file)` roda ao carregar a mídia nas duas ferramentas
e mostra o motivo exato da recusa ao lado do botão e no `title`. Três decisões que o T146 obrigou
a tomar:

- **A verificação não bloqueia enquanto corre.** Desabilitar o botão por precaução trocaria uma
  recusa rara por uma espera em todo carregamento. Se o clique chegar antes da resposta, o
  caminho antigo continua valendo — e ele já dá a mensagem certa.
- **A imagem estática do TextArt não tem fonte a abrir, mas precisa de codificador.**
  `checkEncoderSupport()` é a metade da guarda que responde sem arquivo nenhum.
- **O GIF continua disponível quando o vídeo é recusado.** Ele desenha o `<video>` no canvas e
  não passa por WebCodecs; desabilitá-lo junto seria estender a recusa a quem não a sofre.

**Correção posterior — só recusa definitiva bloqueia.** Na primeira versão qualquer recusa
desabilitava o botão, e isso se mostrou pior que o problema que veio resolver: a verificação roda
**uma vez por arquivo** e nunca reteta, então uma leitura que falhasse por algo passageiro
bloqueava a exportação para sempre, sem oferecer nem uma segunda tentativa. Foi visto na prática,
com uma das fixtures da suíte E2E sendo recusada de forma intermitente sob carga.

Agora só `CodecNaoSuportado` bloqueia — um navegador não ganha decodificador entre um clique e
outro. `FonteIlegivel` vira aviso: o motivo aparece, o botão continua clicável, e se a fonte for
mesmo ilegível a exportação falha com a mesma mensagem tipada, que é o comportamento anterior ao
T146. A guarda passou a ser estritamente melhor que o que havia antes dela, em vez de trocar um
modo de falha por outro.

---

## DT-022 — Fixture determinística com índice de quadro codificado em cor

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

As fixtures atuais (`e2e/global-setup.ts`) são geradas com `MediaRecorder` capturando um canvas
a 10 fps, com a cor de fundo alternando a cada 100 ms. Isso basta para responder "a gravação
tem conteúdo e não está preta" — que é o que `assertRecordingPlaysContent` verifica — mas não
serve para o que este ciclo precisa provar: cadência constante, ausência de quadro duplicado,
corte exato no quadro e emenda sem buraco.

Os motivos: a fixture tem taxa variável (o próprio `MediaRecorder` a produziu), não tem
duração declarada confiável, e a alternância entre duas cores não permite identificar *qual*
quadro da fonte um quadro da saída representa.

### Alternativas avaliadas

| Opção | Prós | Contras |
|---|---|---|
| Fixture binária versionada no repositório | Determinística por definição | Arquivo binário no git; precisaria ser gerada por ferramenta externa (instalação) |
| Manter `MediaRecorder` e afrouxar as asserções | Nenhuma mudança | Não permite provar cadência nem corte exato — justamente o que o ciclo entrega |
| **Gerar com `mediabunny` no `global-setup`** | CFR exato, duração declarada, sem instalação (roda no Chromium do Playwright, que já é lançado ali) | Fixture depende da mesma biblioteca que está sendo testada no caminho de escrita |

### Decisão

**Gerar com `mediabunny` no `global-setup`.** Vídeo CFR de 25 fps, 4 s, 320×180. O `webServer`
do Playwright sobe **antes** do `globalSetup` (`createPluginSetupTasks` precede `globalSetups`
em `playwright/lib/runner/index.js`), então a página do setup tem servidor disponível; ainda
assim, o módulo é servido por `page.route` a partir de `dist/bundles/mediabunny.min.mjs`, o que
mantém o setup independente do Vite.

### O índice vai em blocos binários, não em cor

A primeira versão desta decisão codificava o índice na cor do quadro (`r = idx & 0xff`). Um
spike mostrou que **isso não sobrevive à compressão com perdas**: pedindo o quadro 50 de um
VP9 recém-escrito, cuja cor deveria ser `rgb(50,100,205)`, a leitura devolveu `rgb(49,100,203)`.
Com um passo de 1 por quadro, índices vizinhos ficam indistinguíveis — e o clipe exportado
passa por *duas* gerações de compressão, não uma.

O índice é gravado em **8 blocos chapados de preto ou branco**, um por bit. Áreas grandes de
luminância extrema sobrevivem a qualquer quantização com folga, e a leitura vira um limiar em
128 — imune a desvio de alguns níveis. Os 100 quadros da fixture cabem em 7 bits; o oitavo fica
como verificação de paridade, para que um quadro mal lido seja detectado em vez de virar um
índice plausível e errado.

A paridade é **ímpar**, não par. Com paridade par, um quadro inteiramente preto tem zero blocos
brancos, fecha a paridade e decodifica como índice 0 — e tela preta é justamente um dos defeitos
que estes testes precisam detectar. Isso apareceu na prática: o T111 acusou "quadros lidos de 0
a 99" num clipe de 0,5 s, e a suspeita inicial recaiu sobre quadros pretos se passando por
quadro 0. Com paridade ímpar, tanto o quadro todo preto (0 brancos) quanto o todo branco (8
brancos) são rejeitados como ilegíveis.

O fundo continua colorido e variando, para que as asserções que já existem
(`assertRecordingPlaysContent`, que exige conteúdo não-preto e variação ao longo do clipe)
continuem valendo sobre a fixture nova.

Ler os blocos de um quadro da saída devolve o índice do quadro da fonte que o originou — é
isso que torna possível afirmar "o segmento começou exatamente no quadro 50" e "não há quadro
repetido na emenda".

O acoplamento apontado no contra é aceitável e limitado: a fixture exercita o caminho de
**escrita** do `mediabunny`, enquanto o analisador (`e2e/clipAnalysis.ts`) exercita o de
**leitura**. Um erro que se cancelasse nos dois sentidos ainda seria pego pelas asserções de
índice, que comparam contra valores calculados independentemente pelo teste.

---

## DT-023 — O compositor substitui o canvas de pré-visualização na exportação

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

O TextArt desenhava overlays num `<canvas>` visível e gravava esse canvas com
`captureStream(30)`. Tudo o que estava na tela ia para o arquivo — inclusive o que não devia:
a caixa de seleção do overlay escolhido e as guias de alinhamento. O código contornava isso
escondendo os dois enquanto `recordingState !== 'idle'`, o que também tirava do usuário a
referência visual justo quando ele mais queria conferir o enquadramento.

Pior que isso, a pré-visualização passava a ser um **compromisso de desempenho**. O
`blur(24px)` do modo 9:16 custa caro por quadro; enquanto ele estivesse no caminho da gravação,
qualquer otimização da pré-visualização mexia no arquivo gerado. Foi o T113 que mediu o preço:
`deltas entre 3,0 ms e 57,0 ms`, o pior jitter de toda a rede de segurança.

A exportação offline abre uma terceira opção que não existia antes: desenhar num canvas que
**ninguém vê**.

### Decisão

A exportação nunca lê o canvas de pré-visualização. `FrameComposer` (T117) recebe o quadro
decodificado e o contexto de saída; `createOverlayComposer` (T128) desenha fundo e overlays
nesse contexto. `drawOverlay` e `drawBlurredBg` são compartilhados entre os dois caminhos —
uma implementação só, dois destinos.

Três consequências que valem estar escritas:

**O tempo dos overlays é o da fonte.** `FrameContext.sourceTime` é o instante do vídeo que
alimenta aquele quadro, não `performance.now()`. A animação exportada coincide com a
pré-visualizada independentemente de quanto tempo de parede a exportação levou. Foi isso que
tornou o T112b possível: um overlay declarado para aparecer em 1,5 s aparece exatamente na
metade de um trecho 1,0–2,0 s, sempre.

**A resolução de saída é a do canvas de edição.** As coordenadas dos overlays são as do canvas
onde o usuário os posicionou; qualquer outra escala deslocaria todos eles. Daí o
`outputSize` explícito em `exportClip` — o TextArt não usa o seletor de resolução do Frame
Extractor, e não é um esquecimento.

**`drawBlurredBg` deixou de aceitar um elemento do DOM.** Um `VideoSample` decodificado não é
`CanvasImageSource`. O que a função passou a pedir é `BlurDrawable` — largura, altura e "sei me
desenhar num retângulo" —, com adaptadores para o elemento de mídia e para o quadro. É o mínimo
que as duas fontes têm em comum, e evita duplicar a geometria de cover/contain.

A caixa de seleção e as guias continuam escondidas durante a exportação, mas agora por escolha
de interface, não por necessidade técnica: elas não têm mais como entrar no arquivo.

---

## DT-024 — Trechos normalizados na lista, e não só na exportação

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

Cada ferramenta tinha o seu `segments` com `addSegment: (s) => [...segments, s]` e nenhuma
validação. Ordenação, corte na duração, descarte de trecho degenerado e fusão de sobreposições
aconteciam só dentro de `buildTimeline`, na hora de exportar (D10). A lista na tela e o arquivo
gerado podiam discordar: dois trechos sobrepostos apareciam como dois e saíam como um.

### Alternativas avaliadas

| Opção | Prós | Contras |
|---|---|---|
| Manter a normalização só na exportação | Índice ↔ trecho estável; nada muda sob os pés do usuário | A lista mente sobre o que vai ser exportado — foi o que o T110 expôs |
| **Normalizar ao adicionar** | O que está na lista é o que sai no arquivo | `updateSegment(índice, …)` deixa de fazer sentido: a lista se reordena e funde a cada inserção |
| Normalizar e avisar | Transparente | Um aviso a explicar por que dois trechos viraram um é pior do que simplesmente mostrar um |

### Decisão

**Normalizar ao adicionar**, com uma regra só: `normalizeSegments(segments, duration?)` em
`shared/utils`, chamada tanto pelo `segmentsSlice` quanto pelo `buildTimeline`. A exportação
continua validando — ela é o contrato do núcleo e não pode depender de quem a chama — mas passou
a ser idempotente na prática.

`duration` é opcional nos dois lugares, com a mesma semântica: sem duração conhecida não há
corte, para que uma fonte ainda sem metadados não transforme todos os trechos em vazios.

`updateSegment` foi removido do `textArtStore`. Ele recebia um índice, e um índice guardado antes
de uma inserção deixou de apontar para o mesmo trecho. Editar é remover e marcar de novo.

### Fatia, não store global

A fatia é uma **fábrica** (`createSegmentsSlice`) espalhada dentro do store de cada ferramenta,
e não um store compartilhado como o `exportStore`. O código é um só; o estado, não. Um store
global faria os trechos vazarem de uma ferramenta para a outra mesmo com mídias diferentes, e a
gravação automática do TextArt passaria a persistir trechos marcados no Frame Extractor. A
passagem entre as ferramentas continua sendo explícita, pelo botão "Usar no TextArt".

### O rascunho mora na fatia

`segmentDraft` — início, fim e "esperando o fim" — saiu do estado local do `SegmentEditor` para
a fatia. Não é acoplamento gratuito: os atalhos `M`, `I` e `O` vivem no registro central de
teclado (T138), que não tem como alcançar o estado local de um componente. Com o rascunho no
store, o editor virou a vista dele, e o teclado e os botões escrevem no mesmo lugar.

---

## DT-025 — Pré-visualização redesenhada por invalidação, e não em laço

**Data:** 2026-07-27
**Status:** Decidida

### Contexto

O `useCanvasRenderer` do TextArt redesenhava em `requestAnimationFrame` incondicional: 60 vezes
por segundo, para sempre, mesmo com o vídeo pausado, nenhum overlay selecionado e nada a mudar
na tela. Enquanto a exportação era gravação em tempo real isso *era* o mecanismo — o arquivo
saía do que o laço desenhava, e cada travada dele entrava no vídeo (D04, D05). Com a exportação
offline o canvas de pré-visualização deixou de ser fonte do arquivo (DT-023), e o laço passou a
ser custo puro.

O laço, porém, cobria de graça três coisas que ninguém tinha declarado como dependências:

- uma imagem de overlay que termina de carregar depois do desenho (o cache de `drawOverlay`
  devolve `null` na primeira chamada);
- as guias de alinhamento, apagadas no `mouseup` — que não escreve em store nenhum;
- a animação de overlay sobre **imagem estática**, cujo tempo vem do relógio e não da mídia
  (T129b), de modo que nada "muda" para avisar que a fase seguinte chegou.

### Alternativas avaliadas

| Opção | Prós | Contras |
|---|---|---|
| Manter o laço com bandeira de sujeira | Nada a declarar; as três dependências continuam cobertas | O laço segue acordando 60×/s para decidir não fazer nada. Adia o custo em vez de removê-lo |
| Só trocar o laço por `requestVideoFrameCallback` no caso de vídeo | Resolve o caso mais pesado sem risco | A imagem estática continua com laço infinito, e a inconsistência entre os dois caminhos vira permanente |
| **Invalidação explícita** | Em repouso, zero desenhos. Cada redesenho passa a ter uma causa nomeada | Exige declarar as três dependências implícitas; um esquecimento vira quadro desatualizado na tela |

### Decisão

**Invalidação explícita.** As fontes de redesenho são:

| Fonte | Mecanismo |
|---|---|
| Quadro de vídeo apresentado | `requestVideoFrameCallback` — inclui o quadro que chega depois de uma busca com o vídeo pausado |
| Overlays, seleção, fundo 9:16, trechos | assinatura do `textArtStore` |
| Entrada e saída da exportação | assinatura do `exportStore`, **só na mudança de `status`** — o progresso muda dezenas de vezes e não altera o desenho |
| Imagem de overlay carregada | `subscribeImageLoads`, acrescentado ao `drawOverlay` |
| Guias apagadas no `mouseup` | `requestRedraw()`, devolvido pelo hook e passado ao `useCanvasInteraction` |
| Mídia carregada | `requestRedraw()` no `onload` / `loadedmetadata` |

Os pedidos são coalescidos em um `requestAnimationFrame`: várias mudanças no mesmo quadro
produzem um desenho só.

**Um único laço sobrevive**, e é declarado como tal: imagem estática *com* overlay animado. Ali
o tempo do desenho vem do relógio de parede percorrendo o trecho, e não existe evento a assinar.
O desenho se reagenda a si mesmo enquanto essa condição valer, e para quando ela deixa de valer.

O risco assumido é o de um redesenho esquecido — algo que muda e não avisa. Ele foi trocado pelo
custo que o laço cobrava o tempo todo, e cada fonte da tabela acima tem um teste que a nomeia
(T144). O teste que dá o critério é o oposto: com vídeo pausado e nada selecionado, o número de
desenhos após o primeiro é **zero**.

---

## DT-026 — A linha de tempo termina no último quadro de vídeo, não na duração do contêiner

**Data:** 2026-07-28
**Status:** Decidida

### Contexto

Defeito relatado em uso: o trecho exportado ficava errado nos segundos finais.

`openMediaInput` obtinha a duração da fonte com `input.computeDuration()`, que — como a própria
documentação do `mediabunny` diz — "must check all tracks" e devolve o **máximo entre elas**. Em
arquivo de câmera ou de gravação de tela, a trilha de áudio quase nunca termina no mesmo
instante que a imagem; sobra um rabo de áudio de alguns décimos a alguns segundos.

Esse máximo era o que `normalizeSegments` usava para limitar os trechos. Um trecho marcado até o
fim do vídeo — que é o que a barra de posição oferece, já que `<video>.duration` também reporta a
duração do contêiner — ficava mais longo que a imagem disponível. `exportClipVideo` então pedia
quadros para instantes que a faixa de vídeo não cobre, e a saída ganhava segundos a mais no fim
**com o último quadro congelado**.

Reproduzido com uma fixture de 4 s de vídeo e 6 s de áudio: o clipe saía com 150 quadros em vez
de 100 (T149).

### Decisão

`MediaInput.duration` passa a ser `videoTrack.computeDuration()` — o instante do último pacote da
faixa de **vídeo**. É o limite do que faz sentido exportar: além dele não há imagem, e um clipe
de vídeo cujo fim não tem imagem não está certo em nenhuma leitura.

Como consequência, o áudio também é cortado no mesmo ponto (`exportClipAudio` recebe a mesma
linha de tempo), o que mantém as duas faixas coerentes. E um trecho marcado inteiramente dentro
da cauda só de áudio passa a ser recusado com `TrechoVazio` em vez de gerar um arquivo sem
imagem.

### Duas correções que vieram junto

**`passthroughComposer` não limpa mais o canvas quando não há quadro.** Ele fazia
`ctx.clearRect(...)`, e canvas limpo é transparente — o codificador grava transparente como
**preto**. Era o único ponto do pipeline capaz de transformar "não tenho quadro para este
instante" em tela preta. Agora o canvas fica como está, repetindo o último quadro desenhado:
repetir é o pior caso aceitável, pintar preto não é.

**`exportClip` reporta os quadros escritos, não os planejados.** `frames` e `duration` vinham de
`timeline.totalFrames`; passam a vir do retorno de `exportClipVideo`. Se a saída encurtar por
qualquer motivo, o metadado acompanha em vez de descrever a intenção.

### O que a investigação NÃO confirmou

O relato mencionava tela **preta**, e nenhuma das duas reproduções produziu preto — as duas
produziram o último quadro **congelado**. O motivo apareceu na investigação: `samples(início, fim)`
do `mediabunny` recua até o keyframe anterior e continua entregando os quadros finais mesmo com
o início pedido além do fim do vídeo, de modo que o compositor quase nunca recebe `null` com uma
fonte real.

A explicação pelo "último quadro escuro" foi **descartada** pelo relato seguinte: o vídeo de
origem não tinha nenhum quadro preto. O que veio junto foi a pista certa — fps fracionário — e
levou ao DT-027.

---

## DT-027 — O quadro da fonte é escolhido por proximidade, não por "o último que começou"

**Data:** 2026-07-28
**Status:** Decidida

### Contexto

Segunda rodada do defeito relatado em uso, com a informação que faltava: o vídeo de origem não
tinha quadro preto nenhum, o tamanho da saída estava correto, e a suspeita do usuário era **fps
fracionário — 29,97 em vez de 30**. A suspeita estava certa.

`exportClipVideo` escolhia, para cada instante de saída, *o último quadro da fonte cujo início
não passou dele* — o quadro que estaria na tela naquele momento. O critério é correto quando as
duas grades de tempo coincidem. Elas não coincidem:

- o **contêiner arredonda** os instantes da fonte (o WebM, para milissegundos inteiros);
- `sourceTime` avança em passos de `1/fps` **exatos**, com o fps estimado da própria fonte.

A 29,97 fps o passo é 33,3667 ms e os quadros da fonte estão em 0, 33, 67, 100, 133, 167 ms. O
instante de saída 2 cai em 66,73 ms — **0,27 ms antes** do quadro 2, que está em 67. Pelo critério
antigo isso significa "o quadro 2 ainda não começou", e a saída repetia o quadro 1. O quadro 2
era descartado logo depois.

Medido com uma fixture de 100 quadros a 29,97 fps, a saída era:

```
0 1 1 3 4 4 6 6 7 9 9 10 12 12 14 14 15 17 17 18 20 20 21 23 23 25 25 26 ...
```

Um terço duplicado, um terço perdido — trepidação visível, num arquivo com duração e cadência
perfeitas. O defeito é invisível para todo teste que só olhe timestamps.

### Decisão

O quadro escolhido passa a ser o **mais próximo** do instante pedido, e não o último que começou
antes dele. Com a mesma fixture, a saída passa a ser `0 1 2 3 … 99` — cópia quadro a quadro.

Duas sutilezas que o critério precisa respeitar:

- **Empate fica com o quadro anterior.** É o que está na tela no instante pedido, e é o que
  preserva o corte exato nas bordas do trecho, verificado por T108 e T111.
- **A comparação leva folga de 1 µs.** Num empate exato, `0,1 − 0,08` sai maior que `0,12 − 0,1`
  em ponto flutuante, e sem a folga o desempate cairia para o lado errado — foi o que o teste do
  T118 pegou na primeira tentativa.

De quebra, o critério novo elimina o único caminho que restava para tela preta: com `current`
ainda nulo a distância é `Infinity`, então o primeiro quadro que chega é sempre aceito. Antes,
um trecho cujo primeiro quadro tivesse instante maior que o início pedido deixava `current` nulo
e o compositor pintava preto.

### Por que não foi pego antes

As fixtures dos T108–T114 têm **25 fps**. O passo é 40 ms exatos, cai redondo na grade de
milissegundos do WebM, e as duas grades coincidem quadro a quadro — o defeito não tem como
aparecer. É o mesmo ponto cego que escondeu o desvio de cadência de 1 ms até a medição do T148:
25 fps é a única taxa comum em que nada disso se manifesta. A fixture a 29,97 fps
(`cfr-2997fps.webm`) existe agora justamente para cobrir esse ponto cego, no T150.

---

## DT-028 — A pré-escuta do trecho para pelo relógio de quadro, e o painel de exportação desceu para baixo da lista

**Data:** 2026-07-28
**Status:** Decidida

### Contexto

Dois pedidos de interface sobre a mesma lista de trechos:

1. cada trecho precisa mostrar a **duração** e oferecer um botão que **reproduz só ele**;
2. o painel de exportação precisa sair do lado direito e ficar **abaixo dos trechos**, sempre
   visível — sem o botão "Trechos" que o escondia.

### Decisão

**A parada da pré-escuta mora fora do React** (`useSegmentPlayback`). Tocar um trecho é buscar o
início, mandar tocar e parar no fim; o "parar no fim" assina o `TimeSource` do controlador — o
mesmo `requestVideoFrameCallback` que move a barra (DT-020) — em vez de um `setTimeout` calculado
sobre a duração. Um temporizador erraria por tudo que a reprodução real faz: buffer, mudança de
velocidade, quadro atrasado.

A assinatura **só existe enquanto há trecho tocando**. Parado, o relógio continua batendo de 30 a
60 vezes por segundo sem ninguém escutando, e o custo medido pelo T145 continua sendo zero.

**O trecho em reprodução é guardado por valor, não por índice.** A lista é renormalizada a cada
inserção — ordena e funde sobreposições (DT-024) —, então um índice guardado passaria a apontar
para outro trecho. Guardado por valor, o trecho que foi fundido simplesmente deixa de casar com
qualquer linha, e nenhuma linha fica destacada por engano.

**O `isPlaying` sozinho não serve para detectar "pausou por fora".** Ele ainda é `false` no
instante do clique — o evento `play` chega alguns milissegundos depois. Sem uma marca de "já
começou", a reprodução se cancelaria antes de começar.

**O rodapé saiu de dentro da caixa rolante dos trechos.** A caixa tem altura máxima e rola; a
lista cresce sem limite. Com o rodapé dentro dela, "sempre visível" duraria até o quarto trecho
marcado e o botão de exportar sumiria abaixo da dobra. Fora dela, a lista rola e os controles
ficam. O TextArt herda a mesma mudança, com a mesma justificativa.

**O vídeo do Frame Extractor cedeu altura: 45vh → 35vh.** O painel de exportação ocupa espaço
vertical que antes estava na coluna da direita. Sem essa cessão, a coluna central (que tem
`overflow: hidden`) cortaria a grade de quadros a zero — e, em telas curtas, os próprios controles
de exportação.

### Consequências

- `SegmentEditor` recebe `playback` **opcional**. Ausente, a lista traz só o botão de remover: é o
  caso da imagem estática do TextArt (T129a), que tem linha de tempo e trechos mas não tem vídeo
  para tocar.
- O botão "Trechos" deixou de existir. Os testes de ponta a ponta que o clicavam para abrir a
  seção (T096, T097, T099, T100–T103, T148 e a rede do clip-export) perderam esse passo.

---

## DT-029 — Resolução de saída no TextArt: os overlays vivem no espaço do canvas de edição

**Data:** 2026-07-28
**Status:** Decidida

### Contexto

O TextArt exportava sempre na resolução do canvas de edição. O comentário no `ExportControls`
dizia por quê, e estava certo:

> A resolução é a do canvas de edição: as coordenadas dos overlays são as dele, e qualquer outra
> escala deslocaria todo mundo.

O pedido é oferecer a mesma escolha de resolução que o Frame Extractor tem. Só que ali a
exportação é uma cópia: o codificador redimensiona o quadro e acabou. Aqui existe uma segunda
camada — texto, emoji e imagem — posicionada em pixels do canvas de edição, com `fontSize`,
`strokeWidth` e deslocamento de sombra também em pixels dele.

### Decisão

O compositor passa a receber o **espaço de edição** (`designSize`) além das dimensões de saída, e
aplica `ctx.scale(width/designWidth, height/designHeight)` **em volta do desenho dos overlays** —
nunca em volta do quadro de fundo, que já é desenhado nas dimensões da saída.

Escalar a transformação, e não cada propriedade, é o que mantém a correção: `fontSize`,
`strokeWidth`, offset e raio de sombra acompanham juntos, sem lista de campos a manter
sincronizada. Um overlay rotacionado continua correto porque a rotação acontece dentro da escala.

Sem `designSize`, o compositor assume que a saída **é** o espaço de edição — que é exatamente o
comportamento anterior. A mudança é aditiva.

`recommendedBitrate` saiu de `features/frame-extractor/utils` para `shared/utils`: as duas
ferramentas passam a ajustar o bitrate ao escolher a resolução, e uma ferramenta importando o
utilitário da outra seria pior que movê-lo.

### O que a escala NÃO conserta

Reduzir a resolução reduz a qualidade do texto de verdade — um contorno de 2 px em 1080p vira
1,3 px em 720p e serrilha. A escolha continua sendo do usuário, e o `title` do seletor avisa que
é redimensionamento, não reconstrução. O caminho para texto nítido em resolução alta é editar
num canvas maior, não exportar maior.

---

## DT-030 — O centro do workspace ocupa 9 colunas, não 8

**Data:** 2026-07-28
**Status:** Decidida

O `WorkspacePanels` dividia a tela em 8/4. O centro é onde a mídia aparece — vídeo, canvas de
edição, grade de quadros — e é o que se quer maior; o painel lateral é uma coluna de controles
(botões, selects, sliders), que cabe em menos espaço sem quebrar linha. Passou para 9/3.

Em telas abaixo de `xl` nada muda: as duas colunas já eram `col-12` e empilham.

Vale para as três ferramentas, porque a casca é uma só. O painel lateral do TextArt é o mais
carregado (formulários de overlay) e é o teste real da mudança: em 1920 px ele passa de 640 para
480 px, e os campos continuam cabendo.

---

## DT-031 — O canvas do TextArt cresce até a coluna, e a superfície não estica

**Data:** 2026-07-28
**Status:** Decidida

### Contexto

Na tela do TextArt o canvas aparecia no tamanho do arquivo, encostado no canto, com a largura da
coluna sobrando ao lado — e um vazio enorme entre ele e a barra de posição, que ficava colada no
rodapé da janela.

Duas causas independentes, que se somavam:

1. **`max-width` só sabe encolher.** O canvas usava `max-width: 100%` com `max-height: 100%`.
   Uma mídia menor que a coluna fica no tamanho do arquivo: `max-*` nunca amplia.
2. **A superfície esticava.** No modo `canvas`, o `PlayerSurface` envolvia o canvas em um
   `flex-grow-1`, que tomava toda a sobra vertical da coluna. Os controles eram empurrados para
   baixo dessa sobra, e o vazio aparecia entre o canvas e eles.

### Decisão

**Tamanho:** com zoom 1, a largura passa a ser `min(100%, calc(altura-máxima × proporção))` com
`height: auto`. O primeiro termo ocupa a coluna; o segundo impede a altura de estourar quando a
mídia é larga. A proporção é a **intrínseca** — largura/altura do bitmap —, medida junto com o
tamanho exibido pelo mesmo `ResizeObserver` que já existia.

`height: auto` é o que garante que não há distorção: o navegador deriva a altura da resolução do
bitmap. A alternativa óbvia — `width: 100%; height: 100%; object-fit: contain` — teria
letterbox dentro da caixa do elemento, e o mapeamento de ponteiro do `useCanvasInteraction`
(`clientX → coordenada do canvas`, por `getBoundingClientRect`) passaria a errar pelo tamanho da
tarja. Arrastar overlay quebraria.

A **resolução do canvas não muda** — e portanto a da exportação também não. Isto é só o tamanho na
tela. O preço é que uma mídia pequena aparece ampliada e mais macia; é o que "caber na coluna"
significa, e o zoom continua disponível para ver pixel a pixel.

**Superfície:** deixa de crescer (`flex-shrink-0`), e os controles voltam a ficar logo abaixo do
canvas. O `overflow-auto` fica: com zoom, o canvas passa a ser maior que a coluna.

O zoom continua partindo do tamanho **exibido**, não da resolução do arquivo — ampliar é ampliar
o que está na tela.

---

## DT-032 — As duas colunas do workspace rolam por conta própria

**Data:** 2026-07-28
**Status:** Decidida

A coluna central era `overflow: hidden`. Enquanto ela só tinha o player e a grade, isso bastava —
a grade tem rolagem própria. Com o painel de exportação descendo para dentro dela (DT-028), o
conteúdo passou a poder ultrapassar a altura da janela, e o que sobrava era **cortado sem aviso**:
não havia como alcançá-lo, e rolar o painel de controles ao lado não ajudava, porque é outro eixo.

Agora as duas colunas são `overflow-auto`. São dois eixos independentes: mexer em um não move o
outro, e nenhum conteúdo fica inalcançável.

No Frame Extractor a grade de quadros ganhou um piso de altura junto (`minHeight: 220`). Com
`minHeight: 0` ela era espremida a zero em janela curta — e um elemento de altura zero com
`overflow-auto` não tem o que rolar, ele simplesmente some. Com o piso, ela transborda a coluna, e
quem rola é a coluna.
