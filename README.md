# Media Tools

Três ferramentas de mídia em um único app **React 19 + TypeScript + Vite**, rodando
inteiramente no navegador — sem backend, sem upload, sem instalação.

| Rota | Ferramenta | O que faz |
|---|---|---|
| `/frames` | **Frame Extractor** | Navega o vídeo quadro a quadro, captura frames como imagem e exporta trechos como vídeo ou GIF |
| `/crop` | **CropLab** | Recorta e redimensiona imagens, com presets verticais e storyboard |
| `/textart` | **TextArt** | Sobrepõe texto, emoji e imagens a uma foto ou vídeo, com animação, e exporta o resultado |

O arquivo do usuário nunca sai da máquina: tudo — decodificação, composição e
codificação — acontece na aba.

## Rodando

```bash
npm install
npm run dev        # http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | `tsc -b` + build de produção |
| `npm test` | suíte unitária (Vitest + jsdom) |
| `npm run test:e2e` | suíte E2E (Playwright, Chromium) |
| `npm run typecheck` | só a verificação de tipos |

**Navegadores-alvo: Chrome e Edge atualizados.** A exportação de vídeo depende de
[WebCodecs](https://developer.mozilla.org/docs/Web/API/WebCodecs_API)
(`VideoDecoder`/`VideoEncoder`) e o player usa `requestVideoFrameCallback`. Não há
caminho alternativo — a decisão e o motivo estão em
[DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) (DT-021). Onde o WebCodecs falta, o
botão de exportar vem desabilitado com o motivo, em vez de falhar no meio do
trabalho.

## Captura de frames

A captura manual pega o quadro que está na tela. A **extração automática** distribui N
quadros pela linha de tempo — e, se houver trechos marcados, a linha de tempo **são os
trechos**: o resto do vídeo não é sequer visitado. Sem trecho marcado, vale o vídeo
inteiro.

`Início %` e `Fim %` valem sobre esse mesmo alcance, não sobre o arquivo: com dois
trechos marcados, "dos 20% aos 80%" quer dizer do tempo marcado. E `Frames` é o
**total**, repartido na proporção da duração de cada trecho — dois trechos e 10 quadros
dão 10 quadros, não 20.

Cada miniatura tem um **X** que a remove da lista, um checkbox para escolher o que entra
no ZIP, e clicar nela a seleciona para baixar ou mandar às outras ferramentas.

## Exportação de trechos

Este é o fluxo que o segundo ciclo de desenvolvimento reescreveu por inteiro. Antes,
salvar um trecho significava **reproduzir** o vídeo e gravar a tela com
`MediaRecorder`. O arquivo saía com engasgos, quadro congelado em cada emenda entre
trechos e sem duração declarada — e piorava quando a máquina estava ocupada, porque a
gravação competia com a interface pelo mesmo tempo real.

Hoje não há reprodução envolvida:

```
arquivo → demux (mediabunny) → decodifica só os trechos marcados
        → compõe cada quadro no canvas de saída
        → codifica com timestamps próprios → contêiner novo
```

O que isso muda na prática:

- **Corte exato no quadro.** O fim do trecho não depende mais do `timeupdate`, que o
  Chrome dispara a cada ~250 ms.
- **Cadência constante**, com desvio máximo de 1 ms entre quadros consecutivos.
- **Sem congelamento nas emendas**: os timestamps são reescritos contínuos entre um
  trecho e o seguinte.
- **Duração declarada** no contêiner, e busca que funciona no player.
- **A interface não entra no arquivo.** Travar a aba, trocar de aba ou minimizar a
  janela não afeta o resultado — a exportação inteira roda fora do tempo real, e mais
  rápido que ele.
- **MP4/H.264 ou WebM/VP9** escritos direto pelo codificador, sem etapa de conversão.

Os trechos são normalizados assim que entram na lista: ordenados, limitados à duração
da mídia e com sobreposições fundidas. O que a lista mostra é o que o arquivo terá.

### Resolução de saída

As duas ferramentas oferecem Original / 480p / 720p / 1080p, e o bitrate sugerido
acompanha a escolha (o slider continua livre para ajuste fino).

No TextArt há uma sutileza: os overlays são posicionados em pixels do **canvas de
edição** — posição, `fontSize`, contorno e sombra. Exportar em outra resolução escala a
transformação em volta do desenho dos overlays, de modo que tudo acompanha junto e nada
sai fora do lugar. O que a escala não faz é criar detalhe: reduzir a resolução serrilha
o texto de verdade. Para texto nítido em resolução alta, edite num canvas maior.

### Marcando trechos

A barra de posição é única e mostra os trechos desenhados por cima. Marque com os
botões do editor ("Marcar início" / "Marcar fim"), digitando os tempos, ou pelo
teclado.

Cada trecho da lista aparece como `início → fim (Duração: MM:SS.mmm)`, com um botão que
**reproduz só aquele trecho** — busca o início, toca e para sozinho no fim — e outro que
o remove. A pré-escuta serve para conferir o corte antes de exportar, e para de verdade
no instante marcado: quem manda parar é o mesmo relógio de quadro apresentado que move a
barra (`requestVideoFrameCallback`), não um temporizador.

No Frame Extractor os controles de exportação ficam logo **abaixo** da lista de trechos,
sempre visíveis — a lista rola dentro da própria caixa, e o botão de exportar não desce
com ela.

## Atalhos de teclado

Valem nas duas ferramentas com linha de tempo (Frame Extractor e TextArt), e ficam
**inteiramente inertes durante uma exportação** — uma seta no meio do trabalho não
tem como estragá-lo.

| Tecla | Ação |
|---|---|
| `←` / `→` | quadro anterior / próximo (pausa o vídeo antes) |
| `Espaço` | reproduzir / pausar |
| `M` | marca o início; com o início já marcado, fecha o trecho |
| `I` / `O` | marca início / fim na posição atual |
| `Home` / `End` | ir ao começo / ao fim |

Com o foco em um campo de texto os atalhos não disparam, exceto `←` e `→` sobre a
própria barra de posição — que é onde a mão do usuário costuma estar ao procurar um
trecho.

## Passagem entre ferramentas

As ferramentas conversam sem passar pelo disco:

- Frame Extractor → **Enviar para CropLab / TextArt** manda o frame selecionado.
- Frame Extractor → **Usar no TextArt** manda o vídeo *e* os trechos já marcados.
- CropLab → **Enviar crop para TextArt**, ou adicionar ao storyboard.

O TextArt salva overlays e trechos automaticamente (IndexedDB) e os restaura quando a
mesma mídia é reaberta.

## Estrutura

```
src/
  app/            layout, rotas
  features/
    frame-extractor/
    crop-lab/
    text-art/
  shared/
    player/       player unificado: controlador, superfície, transporte,
                  barra única, atalhos e fatia de trechos
    export/       núcleo de exportação offline (sem React)
    components/   hooks/  stores/  utils/
  test/           verificadores de qualidade e utilidades de teste
e2e/              Playwright + geração das fixtures determinísticas
```

O `shared/player` é usado pelo Frame Extractor e pelo TextArt; a diferença entre os
dois é configuração, não código. O `shared/export` não depende de React e é testado
com fontes sintéticas.

## Documentação

| Arquivo | Conteúdo |
|---|---|
| [DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) | por que cada escolha estrutural foi feita, e o que foi descartado |
| [TASKS.md](TASKS.md) | plano do ciclo atual: exportação offline e player unificado |
| [ANALISE-FUNCIONALIDADES.md](ANALISE-FUNCIONALIDADES.md) | retrato dos três HTMLs standalone que deram origem ao app |
| [SUGESTOES-FUNCIONALIDADES.md](SUGESTOES-FUNCIONALIDADES.md) | ideias ainda não implementadas |
| [TASKS_OLD01.md](TASKS_OLD01.md) / [DECISOES-TECNICAS_OLD01.md](DECISOES-TECNICAS_OLD01.md) | ciclo anterior (migração dos HTMLs para React) |
