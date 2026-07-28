# Análise de Funcionalidades — Ferramentas de Mídia

> **Este documento é o retrato do ponto de partida, e é mantido assim de propósito.**
> Ele descreve os três HTMLs standalone como estavam **antes** da migração para React —
> incluindo a gravação por `MediaRecorder` do `media-textart.html`, que não existe mais
> em lugar nenhum do app. Para o estado atual — fluxo de exportação, atalhos e como
> rodar — veja o [README.md](README.md); para o porquê de cada mudança,
> [DECISOES-TECNICAS.md](DECISOES-TECNICAS.md). A seção final,
> [Como cada ponto foi resolvido](#como-cada-ponto-foi-resolvido), liga um ao outro.

Análise descritiva das ferramentas existentes no diretório, com vistas à
**unificação de todas em um único aplicativo**. Nenhum arquivo (além deste MD)
foi criado ou alterado.

---

## Visão Geral

O diretório contém **3 aplicações HTML standalone**, cada uma um único arquivo
`.html` com CSS e JavaScript embutidos. Todas rodam 100% no navegador
(client-side), sem backend.

| Arquivo | Nome / Título | Função principal | Entrada | Motor de processamento |
|---|---|---|---|---|
| [frame-extractor.html](frame-extractor.html) | **frame.extract** — Frame Extractor | Extrair frames/thumbnails de vídeo | Vídeo | `<video>` seek + `<canvas>` |
| [image-cropper.html](image-cropper.html) | **CropLab** — Recorte de Imagens | Recortar e redimensionar imagens | Imagem | `<canvas>` (Canvas API) |
| [media-textart.html](media-textart.html) | **Media TextArt** — WORDART | Sobrepor texto/emoji/imagem em foto ou vídeo e exportar/gravar | Imagem **ou** Vídeo | `<canvas>` + `MediaRecorder` |

Tamanhos: frame-extractor ≈ 1053 linhas, image-cropper ≈ 1056 linhas,
media-textart ≈ 1913 linhas.

---

## 1. 🎬 frame.extract — [frame-extractor.html](frame-extractor.html)

**Objetivo:** carregar um vídeo, navegá-lo com precisão de quadro e extrair
frames como thumbnails JPEG.

### Entrada
- Upload de vídeo por clique ou drag-and-drop ([frame-extractor.html:447](frame-extractor.html#L447)).
- `accept="video/*"`; resolve MIME por extensão quando o tipo vem vazio
  (mp4, mov, webm, mkv, avi, ogv, wmv, flv, 3gp, ts/mts) —
  [resolveMime](frame-extractor.html#L459).
- Aviso quando aberto via `file://` (Chrome bloqueia mídia sem origin válida) —
  banner + tratamento de erro de "url safety" ([frame-extractor.html:545](frame-extractor.html#L545)).

### Player de vídeo ([frame-extractor.html:579](frame-extractor.html#L579))
- Player customizado: barra de seek, play/pause, **mute**, clique na área de vídeo.
- **Reprodução reversa** (`startReverse`/`stopReverse`) por `setTimeout` recuando
  `currentTime` ([frame-extractor.html:753](frame-extractor.html#L753)).
- **Avanço/recuo quadro a quadro** baseado no FPS atual ([frame-extractor.html:792](frame-extractor.html#L792)).
- **Detecção automática de FPS** via `requestVideoFrameCallback` (amostra 10
  frames, escolhe o padrão mais próximo: 23.976/24/25/29.97/30/50/59.94/60) —
  [detectFps](frame-extractor.html#L601). Indicador visual (ponto) + seletor manual.
- Tempo exibido com milissegundos.

### Captura de frames
- **Captura manual**: botão "Capturar frame" grava o quadro atual; inserido
  ordenado por tempo ([captureCurrentFrame](frame-extractor.html#L808)).
- **Extração automática**: define nº de frames (3–50), início/fim em % da
  duração; faz seek em cada tempo, aguarda `seeked`, desenha no canvas
  ([runExtraction](frame-extractor.html#L846), [captureFrame](frame-extractor.html#L923)).
- Frames sempre exportados em **JPEG 0.92**; placeholders com shimmer + barra de
  progresso.

### Saída
- Grade de frames (auto + manual, com badge), seleção de uma thumbnail.
- **Resolução de exportação** redimensionável (320/640/1280/1920/original)
  via canvas off-screen ([frame-extractor.html:1022](frame-extractor.html#L1022)).
- Download individual da thumbnail (`<nome>_thumbnail_<tempo>.jpg`).

### Observações
- IIFE com `'use strict'`; helper `$ = getElementById`.
- Revoga `URL.createObjectURL` ao trocar/limpar (gerência de memória cuidadosa).
- Não há "baixar todos" / ZIP — exporta uma thumbnail por vez.

---

## 2. ✂️ CropLab — [image-cropper.html](image-cropper.html)

**Objetivo:** recortar uma região de uma imagem, redimensionar a saída e baixar.

### Entrada
- Upload de imagem por clique/drag-and-drop, drop na viewport inteira
  ([image-cropper.html:520](image-cropper.html#L520)).
- `accept="image/*"` (PNG, JPG, WEBP, GIF, BMP). Lê via `FileReader.readAsDataURL`
  (mais compatível com `file://`/sandbox).
- Canvas de trabalho limitado a **1400×900** mantendo proporção (`dispRatio`).
- GIF é carregado mas **salvo como PNG** (canvas não codifica GIF) — aviso via toast.

### Seleção / recorte ([image-cropper.html:707](image-cropper.html#L707))
- Desenhar seleção arrastando; **8 handles** de redimensionamento + mover;
  cursores dinâmicos por handle.
- Overlay escurecido fora da seleção + **grade de terços** + borda pontilhada
  ([redraw](image-cropper.html#L596)).
- **Modo quadrado** (botão ou tecla Shift, comportamento XOR) com âncora fixa no
  canto/aresta oposto ([constrainSquareResize](image-cropper.html#L810)).
- Suporte a mouse **e touch**.

### Redimensionamento de saída ([image-cropper.html:930](image-cropper.html#L930))
- Campos de largura/altura em px (mantêm proporção via `outScale`).
- Presets de escala 25/50/75/100%; badge de porcentagem.

### Saída
- Recorte renderizado em canvas off-screen nas dimensões escolhidas
  ([saveCrop](image-cropper.html#L994)).
- Download (`<nome>-crop.<ext>`), MIME preservado (jpg/png/webp; gif→png),
  qualidade 0.93.
- **Hook de upload futuro**: se `window.onCropReady` estiver definido, envia o
  Blob em vez de baixar ([image-cropper.html:1018](image-cropper.html#L1018)) —
  ponto de integração já previsto.

### Atalhos
- `Esc`/`Del` limpar seleção, `Enter` salvar, `Shift` quadrado.

### Observações
- Layout em "app" full-screen (header + canvas + toolbars), sem IIFE (escopo global).
- Tema próprio (azul ciano `#00d4ff`, fonte Barlow Condensed).

---

## 3. 🅰️ Media TextArt — [media-textart.html](media-textart.html)

**Objetivo:** carregar imagem **ou** vídeo, sobrepor camadas (texto, emoji,
imagem), e exportar como frame estático ou **gravar um vídeo** com os overlays.
É a aplicação mais completa.

### Entrada
- Upload de imagem ou vídeo (`accept="image/*,video/*"`); roteia por tipo
  ([tryLoad](media-textart.html#L658), [loadImage](media-textart.html#L665),
  [loadVideo](media-textart.html#L695)).
- Tudo é desenhado em um `<canvas>` no tamanho nativo da mídia; thumbnail de
  prévia em tempo real ([render](media-textart.html#L1576)).

### Overlays (objetos) — texto, emoji, imagem
- **Texto**: fonte (Impact/Anton/Bebas/Lobster/Pacifico/etc., agrupadas),
  negrito/itálico, alinhamento, tamanho, cor, contorno (cor+espessura), sombra
  (cor/blur/offset), rotação ([makeObj](media-textart.html#L1139)).
- **Emoji**: picker com 6 categorias ([EMOJI_CATS](media-textart.html#L1164)).
- **Imagem sobreposta**: opacidade, escala, rotação ([media-textart.html:1237](media-textart.html#L1237)).
- Interação no canvas: arrastar, **redimensionar por handle**, **rotacionar por
  handle** (snap 15° com Shift), duplo-clique cria texto, setas para ajuste fino
  ([onDown](media-textart.html#L1636), [onMove](media-textart.html#L1672)).
- **Guias de snap** (centro/bordas do canvas e alinhamento com outros objetos)
  com feedback visual ([checkGuides](media-textart.html#L1724)).
- Lista lateral de overlays com seleção/remoção.

### Player de vídeo (quando vídeo) ([media-textart.html:553](media-textart.html#L553))
- Play/pause, **reprodução reversa** (via `createImageBitmap` em `onseeked`),
  passo a passo por frame, mute, seek, seletor de FPS — espelha o player do
  frame-extractor.

### Cortes / Gravação ([media-textart.html:1005](media-textart.html#L1005))
- **Segmentos de corte** (lista de `{start, end}`): adicionar, marcar
  início/fim na posição atual, editar tempos, barra de seek colorida mostrando
  os trechos ([renderSegments](media-textart.html#L937), [updateSeekBarColor](media-textart.html#L969)).
- **Gravação em tempo real** com `MediaRecorder`: desenha o canvas (com overlays)
  num canvas off-screen na resolução de saída, `captureStream(30)`, junta áudio
  do vídeo, bitrate ajustável (2–25 Mbps), opção "sem áudio".
- Reproduz só os segmentos definidos, pulando entre eles
  ([checkSegmentBoundary](media-textart.html#L989)); sem cortes grava o vídeo
  inteiro. Saída MP4 (Chrome 130+) ou WebM, conforme suporte
  ([candidates](media-textart.html#L1024)).

### Exportação de frame
- Resolução (original / 75 / 50 / 25% / 1080p / 720p / 480p — por altura)
  ([getOutputSize](media-textart.html#L1865)).
- Exporta PNG ou JPG do canvas (desselecionando overlays antes) — [save](media-textart.html#L1879).

### Observações
- Escopo global, handlers `onclick=` inline no HTML.
- `requestAnimationFrame` redesenha continuamente quando há vídeo
  ([startVideoLoop](media-textart.html#L778)).

---

## Matriz de Sobreposição e Diferenças

| Aspecto | frame.extract | CropLab | Media TextArt |
|---|:---:|:---:|:---:|
| Entrada vídeo | ✅ | ❌ | ✅ |
| Entrada imagem | ❌ | ✅ | ✅ |
| Player de vídeo (seek, frame-step, reverse, FPS) | ✅ | — | ✅ |
| Detecção automática de FPS | ✅ | — | ❌ (FPS manual) |
| Extrair frame de vídeo → imagem | ✅ (múltiplos) | — | ✅ (frame atual) |
| Recorte de região | ❌ | ✅ | ❌ |
| Redimensionar saída | ✅ (preset) | ✅ (px + preset) | ✅ (preset/altura) |
| Overlays texto/emoji/imagem | ❌ | ❌ | ✅ |
| Cortes + gravação de vídeo | ❌ | ❌ | ✅ (MediaRecorder) |
| Exporta | JPEG | PNG/JPG/WebP | PNG/JPG + MP4/WebM |
| Hook de integração (upload) | ❌ | ✅ `onCropReady` | ❌ |
| Estrutura JS | IIFE estrito | global | global, onclick inline |
| Dependências externas | nenhuma (só Google Fonts) | nenhuma (só Google Fonts) | nenhuma (só Google Fonts) |

---

## Padrões Comuns (candidatos a componentes compartilhados)

Recorrem nas três ferramentas e seriam unificáveis:

- **Área de upload** com clique + drag-and-drop (`dragover`/`dragleave`/`drop`)
  e prévia da mídia.
- **Player de vídeo**: o de [frame-extractor.html](frame-extractor.html) e o de
  [media-textart.html](media-textart.html) são quase idênticos (seek, play,
  reverse, frame-step, mute, seletor de FPS, tempo com ms). Forte duplicação.
- **`formatTime`/`fmtTime`/`fmtTimeMs`** — funções de tempo repetidas.
- **Helper de redimensionamento de saída** (`getOutputSize`/`getOutDims`) e
  presets de escala (25/50/75/100%).
- **Captura de frame do vídeo para canvas** + exportação via `toDataURL`/`toBlob`.
- **Padrão de download** (`<a download>` temporário + `createObjectURL`).
- **Manipulação no canvas** (handles de seleção/redimensionamento, hit-testing,
  conversão de coordenadas tela↔canvas, suporte a touch) — presente em CropLab e
  TextArt com implementações próprias.
- Dois temas escuros distintos: ciano (CropLab) e azul `#4f9eff`
  (frame-extractor e TextArt já compartilham a mesma paleta).

---

## Recomendações para a Unificação

### Arquitetura
- **App único com abas/modos**: *Frames* (extração de vídeo), *Recortar*
  (imagem), *TextArt* (overlays + gravação). frame-extractor e TextArt já usam a
  mesma paleta — adotar esse tema como base e migrar o CropLab para ele.
- **Camada de mídia compartilhada**: um único componente que carrega imagem ou
  vídeo, exibe player (quando vídeo) e expõe o frame atual num canvas. As três
  abas consomem esse canvas.

### Reuso de código
- Extrair **player de vídeo** único (elimina a duplicação frame-extractor ↔ TextArt),
  incluindo detecção automática de FPS (hoje só no frame-extractor — levar para o TextArt).
- Módulo único de **utilitários**: tempo, tamanho de arquivo, download, resolução
  de MIME por extensão, helpers de canvas (hit-test, coordenadas, off-screen export).
- Unificar **upload/drag-and-drop** e o tratamento de erro `file://`/"url safety"
  (hoje só no frame-extractor) para todas as abas.

### Funcionalidades a combinar
- **Recorte (CropLab) aplicável a frame de vídeo**: hoje CropLab só aceita
  imagem; no app unificado o recorte poderia operar sobre o frame atual do vídeo.
- **Extração múltipla de frames (frame-extractor)** poderia alimentar o TextArt
  (anotar um frame) ou o CropLab (recortar um frame).
- Padronizar **exportação** (PNG/JPG/WebP + escolha de qualidade/resolução) num
  único diálogo para todas as abas.
- Adotar o **hook `onCropReady`** do CropLab como padrão de integração para
  todos os tipos de saída (frames, recortes, vídeos gravados).

### Pontos de atenção técnicos
- **Gravação de vídeo via `MediaRecorder`** (TextArt) depende do navegador para
  MP4; em muitos casos sai WebM. Manter o fallback já implementado e comunicar ao
  usuário.
- **Memória**: padronizar a revogação de `URL.createObjectURL` e o fechamento de
  `ImageBitmap`/streams (frame-extractor já faz isso de forma cuidadosa; replicar).
- **Escopo de JS**: frame-extractor usa IIFE estrito; CropLab e TextArt usam
  escopo global com `onclick` inline. Na unificação, padronizar (módulos/IIFE) e
  prefixar IDs por aba para evitar colisões (ex.: ambos têm `#canvas`, `sel`, `img`).

---

## Como cada ponto foi resolvido

Fechamento do ciclo (T147). Cada recomendação acima, e onde ela foi parar.

| Ponto levantado aqui | Situação | Onde |
|---|---|---|
| App único com abas/modos | Feito: rotas `/frames`, `/crop`, `/textart` sob um layout comum | `src/app/routes.tsx` |
| Player de vídeo único (a "forte duplicação") | Feito: um controlador dono do elemento, publicado por contexto, com superfície, transporte, barra única e atalhos | `src/shared/player/`, DT-018 |
| Detecção de FPS levada ao TextArt | Feito por consequência: o fps detectado virou propriedade do controlador, e não mais estado preso ao player do frame-extractor | `useVideoController` |
| `formatTime`/`fmtTime`/`fmtTimeMs` e demais utilitários repetidos | Feito | `src/shared/utils/` |
| Upload/drag-and-drop unificado | Feito | `FileDropZone`, `EmptyDropZone` |
| Manipulação no canvas (handles, hit-test, coordenadas) | Parcial: CropLab e TextArt continuam com implementações próprias — as interações são diferentes o bastante para que unificá-las custasse mais do que rende | — |
| Dois temas escuros distintos | Feito: paleta única para as três, com alternância claro/escuro | `src/app/ThemeProvider.tsx`, `ThemeToggle` |
| Recorte aplicável a frame de vídeo | Feito: "Enviar para CropLab" a partir do frame capturado | `sendMediaToTool` |
| Extração de frames alimentando outras ferramentas | Feito: frame → CropLab ou TextArt; vídeo + trechos → TextArt | `sendSegmentsToTextArt` |
| Hook `onCropReady` como padrão de integração | Descartado: a passagem entre ferramentas acontece por store compartilhado e IndexedDB, dentro do mesmo app — um hook global no `window` resolveria um problema que a unificação eliminou | — |
| **`MediaRecorder` "manter o fallback e comunicar ao usuário"** | **Invertido.** O `MediaRecorder` foi apagado por completo, e com ele os contornos que existiam para compensá-lo. A recomendação fazia sentido enquanto a gravação em tempo real era o único caminho; o diagnóstico de doze defeitos (D01–D12) mostrou que ela *era* o problema | DT-015, DT-021 |
| Revogação de `URL.createObjectURL` e fechamento de recursos | Feito | `useMediaLoader`, `VideoSample.close()` no exportador |
| Escopo de JS e colisão de IDs | Resolvido pela migração: módulos ES, componentes isolados, sem `onclick` inline | — |

As sete "funcionalidades para serem adicionadas" listadas abaixo estão todas
entregues: persistência em IndexedDB, presets verticais no CropLab, fundo 9:16 borrado
no TextArt, opacidade por overlay, animação de texto (aparecer, desaparecer,
piscante), a reimplementação em React/TS e a alternância entre tema claro e escuro.

---

## Funcionalidades para serem adicionadas

- Funcionalidade para manter algumas informações salvas no localStorage ou IndexedDB (ex: informações e configurações dos overlays, trechos do corte, etc)
- Preset de quadros para crop considerando layout vertical (padrão tiktok e instagram)
- Preset de gravar trecho de vídeo horizontal centralizando-o na tela e preenchendo fundo com imagem blurred de algum quadro do vídeo
- Possibilidade de deixar texto e emojis com transparência
- Animação dos textos (aparecer, desaparecer, piscante)

- Implementar em React/TS
- Incluir modos claro/escuro no layout
