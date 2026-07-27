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
(T108), função pura e testável sem WebCodecs — hoje essa validação não existe em lugar
nenhum (D10).

### O trecho é a única fonte da duração

A regra vale igualmente quando não há vídeo. O TextArt permite animar overlays sobre uma
**imagem estática**, e nesse caso o relógio da animação hoje é `performance.now()/1000`
([useCanvasRenderer.ts:287](src/features/text-art/hooks/useCanvasRenderer.ts#L287)): a
pré-visualização anima em laço contínuo desde que a página carregou, sem começo nem fim
definidos. Como as animações de overlay são declaradas em tempos absolutos (`timeStart` /
`timeEnd`, em `resolveAnimation`), não havia como saber que intervalo exportar.

**A duração da saída vem sempre dos instantes inicial e final do trecho marcado.** Com
vídeo, o exportador decodifica a fonte nesse intervalo; com imagem estática, gera
`(fim − início) × fps` quadros da mesma imagem, avançando `tFonte` normalmente — as
animações são avaliadas contra esse relógio, exatamente como no caso com vídeo. Não é
preciso criar campo novo de duração: o editor de trechos, que hoje só aparece para vídeo,
passa a valer para imagem também (T121a).

Consequência desejada: a pré-visualização adota o mesmo relógio (T121b), e o que se vê na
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
são removidos em T135.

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
(T137) — não a página inteira.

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
apagados em T118, junto com os testes que os cobrem.

A recusa de uma fonte deixa de ser um caso de degradação e passa a ser um caso de erro
explícito: `checkExportSupport(file)` (T115) roda **antes** de habilitar o botão de exportar
e, quando recusa, desabilita o botão com o motivo exato (T138). O usuário descobre o problema
no momento de carregar o arquivo, não no meio de uma exportação.

Se a recusa se mostrar frequente na prática — algo que a escolha de Chrome/Edge como alvo
torna improvável — a resposta correta será acrescentar o codec faltante à configuração do
decodificador, não ressuscitar a captura em tempo real.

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

**Gerar com `mediabunny` no `global-setup`.** Vídeo CFR de 25 fps, 4 s, 320×180, com cada
quadro pintado numa cor que codifica seu índice (`r = idx & 0xff`, com `g` e `b` como
verificação). Ler a cor média de um quadro da saída devolve o índice do quadro da fonte que o
originou — é isso que torna possível afirmar "o segmento começou exatamente no quadro 50" e
"não há quadro repetido na emenda".

O acoplamento apontado no contra é aceitável e limitado: a fixture exercita o caminho de
**escrita** do `mediabunny`, enquanto o analisador (`e2e/clipAnalysis.ts`) exercita o de
**leitura**. Um erro que se cancelasse nos dois sentidos ainda seria pego pelas asserções de
índice, que comparam contra valores calculados independentemente pelo teste.
