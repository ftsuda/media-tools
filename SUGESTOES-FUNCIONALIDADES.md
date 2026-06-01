# Sugestões de Novas Funcionalidades

> Gerado em 2026-05-31. Baseado na análise de [ANALISE-FUNCIONALIDADES.md](ANALISE-FUNCIONALIDADES.md) e no estado atual do projeto (todas as 9 fases implementadas).

---

## Alta prioridade / alto impacto

### 1. Download em lote (ZIP) no Frame Extractor
O documento de análise já apontou essa lacuna. Usando `fflate` ou `JSZip` (sem backend), o usuário poderia baixar todos os frames extraídos de uma vez.

- **Fluxo:** selecionar frames na grade → "Baixar selecionados" → `.zip`
- **Impacto técnico:** se encaixa naturalmente no `frameExtractorStore` existente
- **Dependência:** `fflate` ou `JSZip` (leve, client-side)

### 2. Crop a partir de frame de vídeo
Hoje o CropLab só aceita imagem. Bastaria capturar o frame atual do vídeo e injetá-lo no `cropStore`.

- **Fluxo:** Frame Extractor → selecionar frame → "Abrir no CropLab"
- **Impacto técnico:** usa `useCaptureFrame` (já existente) + injeção no `mediaStore` compartilhado
- **Valor:** integração natural entre abas sem novo upload

### 3. Animação de overlays no TextArt [DONE]
Já listado no documento de análise. Afeta diretamente a gravação via `MediaRecorder`.

- **Tipos:** `fadeIn`, `fadeOut`, `blink`, `typewriter`
- **Impacto técnico:** enum `animation` no modelo `Overlay` + delta de tempo no loop de render (`useCanvasRenderer`)
- **Valor:** diferencial forte para criadores de conteúdo

---

## Média prioridade / experiência de uso

### 4. Undo/Redo no CropLab e TextArt
Muito requisitado em ferramentas de edição. O Zustand já está configurado.

- **Implementação:** middleware `temporal` do pacote `zundo`, ou pilha manual de snapshots de estado no store
- **Atalhos:** `Ctrl+Z` / `Ctrl+Shift+Z`

### 5. Transparência em texto/emoji no TextArt [DONE]
Já citado no documento. Baixo esforço, alto valor percebido.

- **Impacto técnico:** propriedade `opacity: number` (0–1) no modelo `Overlay`, aplicada via `ctx.globalAlpha` no renderer
- **UI:** slider de opacidade no painel de propriedades do overlay

### 6. Preset "vídeo vertical com fundo borrado" [DONE]
Para o TextArt: canvas 9:16, vídeo original centralizado, fundo preenchido com um frame do vídeo com blur.

- **Casos de uso:** repost de conteúdo horizontal no TikTok/Reels/Shorts
- **Impacto técnico:** modo de layout adicional no `useCanvasRenderer`; fundo via `ctx.filter = 'blur(Xpx)'`

### 7. Histórico de exportações recentes
Salvar metadados dos últimos N downloads (nome, ferramenta, timestamp, dimensões) em `IndexedDB`.

- **UI:** painel lateral ou modal com lista de exportações recentes
- **Complementa:** a persistência já implementada na Fase 8

---

## Menor esforço / quick wins

### 8. Compartilhar via Web Share API
Em mobile, chamar `navigator.share({ files: [blob] })` em vez de forçar download.

- **Degradação graciosa:** botão "Compartilhar" cai para download quando a API não estiver disponível
- **Verificação:** `if (navigator.canShare && navigator.canShare({ files: [blob] }))`

### 9. Atalhos de teclado globais
Expandir e documentar os atalhos existentes.

- **Propostas:** `1`/`2`/`3` para trocar de aba, `Space` play/pause global, `←`/`→` frame-step no player ativo
- **Impacto técnico:** listener global no `AppLayout`, delegando para o store da aba ativa

### 10. Modo de comparação A/B no Frame Extractor
Selecionar dois frames na grade e visualizá-los lado a lado com slider divisor (split-view).

- **Casos de uso:** comparar momentos de uma cena, verificar diferenças sutis entre frames
- **Implementação:** componente de split-view com `clip-path` ou `overflow: hidden` + drag no divisor

---

## Técnica / manutenção

### 11. Web Worker para extração automática de frames
Hoje `runAutoExtraction` bloqueia o event loop durante seeks repetidos em extrações longas.

- **Implementação:** mover o loop de seek+capture para um Worker com `OffscreenCanvas`
- **Impacto:** UI não trava durante extrações de 20+ frames; barra de progresso mais fluida

### 12. PWA / instalação offline
Adicionar `vite-plugin-pwa` com service worker e manifest.

- **Esforço:** baixo — o app já é 100% client-side, sem backend para cachear
- **Resultado:** app instalável no desktop e mobile, funciona offline

---

## Referência cruzada com documento de análise

Funcionalidades já listadas em [ANALISE-FUNCIONALIDADES.md](ANALISE-FUNCIONALIDADES.md) e contempladas aqui:

| Item original | Sugestão correspondente |
|---|---|
| Salvar configurações no localStorage/IndexedDB | #7 Histórico de exportações |
| Preset de crop vertical (TikTok/Instagram) | Já implementado na Fase 6 (VerticalPresets) |
| Preset vídeo horizontal com fundo blurred | #6 Preset "vídeo vertical com fundo borrado" |
| Transparência em texto/emoji | #5 Transparência nos overlays |
| Animação de textos | #3 Animação de overlays |
