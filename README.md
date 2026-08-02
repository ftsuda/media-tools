# Media Tools

Three media tools in a single **React 19 + TypeScript + Vite** app, running entirely
in the browser — no backend, no upload, no install.

| Route | Tool | What it does |
|---|---|---|
| `/frames` | **Frame Extractor** | Steps through a video frame by frame, captures frames as images and exports segments as video or GIF |
| `/crop` | **CropLab** | Crops and resizes images, with vertical presets, adjustments and a storyboard |
| `/textart` | **TextArt** | Overlays text, emoji and images on a photo or video, with animation, and exports the result |

The user's file never leaves the machine: everything — decoding, composition and
encoding — happens in the tab.

## Running

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | development server |
| `npm run build` | `tsc -b` + production build |
| `npm test` | unit suite (Vitest + jsdom) |
| `npm run test:e2e` | E2E suite (Playwright, Chromium) |
| `npm run typecheck` | type check only |

The E2E suite reuses whatever dev server is already listening on port 5173. If another
project holds that port, the whole suite runs against the wrong app: use
`E2E_PORT=5199 npm run test:e2e`. The performance measurements are skipped by default and
only run with `PERF_E2E=1`.

**Target browsers: up-to-date Chrome and Edge.** Video export depends on
[WebCodecs](https://developer.mozilla.org/docs/Web/API/WebCodecs_API)
(`VideoDecoder`/`VideoEncoder`) and the player uses `requestVideoFrameCallback`. There is
no fallback path — the decision and the reasoning are in
[DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) (DT-021). Where WebCodecs is missing, the
export button comes up disabled with the reason, instead of failing halfway through the
work.

## The workspace

The three tools share a single window: a header with the tool switcher, a **session asset
bin** on the left, and the tool itself on the right, split into a center column (the media)
and a side panel (its controls). Both columns scroll on their own.

- **Asset bin.** Every file you open, every frame you send to another tool and every crop you
  generate lands in this list. From there you can open any of them in any compatible tool,
  download it or drop it. The bin survives a reload — it is persisted in IndexedDB — and the
  button in the header shows how many items are in it.
- **Theme.** Light/dark toggle in the header, remembered in `localStorage` (dark is the
  default).
- **Zoom.** All three tools zoom their preview from 0.25× to 4× in 0.25 steps, with a reset
  button. Zoom resets when you load new media.
- **Drop zones.** Every tool accepts drag-and-drop or click-to-pick, and only takes what it
  can handle: video for the Frame Extractor, images for CropLab, either for TextArt.

## Frame capture

Manual capture grabs the frame currently on screen. **Automatic extraction** spreads N frames
over the timeline — and, if there are marked segments, the timeline **is those segments**:
the rest of the video is never even visited. With no segment marked, the whole video counts.

`Start %` and `End %` apply to that same range, not to the file: with two segments marked,
"from 20% to 80%" means of the marked time. And `Frames` is the **total**, split in
proportion to each segment's duration — two segments and 10 frames give 10 frames, not 20.

Each thumbnail has an **X** that removes it from the list, a checkbox to choose what goes into
the ZIP, and clicking it selects the frame to download or send to the other tools. Frames are
captured as JPEG at quality 0.92, and the download can be resized to 320 / 640 / 1280 / 1920 px
wide (or kept at the original size). The ZIP takes the checked frames — or all of them, when
nothing is checked — named after the timestamp of each frame.

## Segment export

This is the flow the second development cycle rewrote entirely. Before, saving a segment meant
**playing** the video and recording the screen with `MediaRecorder`. The file came out with
stutters, a frozen frame at every seam between segments and no declared duration — and it got
worse when the machine was busy, because the recording competed with the interface for the same
real time.

Today there is no playback involved:

```
file → demux (mediabunny) → decode only the marked segments
     → compose each frame onto the output canvas
     → encode with its own timestamps → new container
```

What that changes in practice:

- **Frame-exact cuts.** The end of a segment no longer depends on `timeupdate`, which Chrome
  fires about every 250 ms.
- **Constant cadence**, with at most 1 ms of deviation between consecutive frames.
- **No freeze at the seams**: timestamps are rewritten continuously from one segment to the next.
- **Declared duration** in the container, and seeking that works in the player.
- **The interface does not end up in the file.** Freezing the tab, switching tabs or minimizing
  the window does not affect the result — the whole export runs outside real time, and faster
  than it.
- **MP4/H.264 or WebM/VP9** written directly by the encoder, with no conversion step.

Segments are normalized as soon as they enter the list: sorted, clamped to the media duration
and with overlaps merged. What the list shows is what the file will contain.

### Export options

Both tools offer the same set: **bitrate** (2–25 Mbps), **no audio**, **output resolution**
(Original / 480p / 720p / 1080p) and **container** (MP4/H.264 or WebM/VP9). The suggested
bitrate follows the chosen resolution, and the slider stays free for fine tuning. Export shows
real progress and can be cancelled; a failure is reported in place, with a typed message, and
the keyboard stays inert until it finishes.

In TextArt there is a subtlety: overlays are positioned in pixels of the **editing canvas** —
position, `fontSize`, stroke and shadow. Exporting at another resolution scales the transform
around the overlay drawing, so everything follows along and nothing ends up out of place. What
scaling cannot do is invent detail: reducing the resolution genuinely aliases the text. For
crisp text at high resolution, edit on a larger canvas.

The Frame Extractor also exports the marked segments as an **animated GIF** (10 fps, at most
480 px wide). The GIF does not go through WebCodecs — it draws the `<video>` onto a canvas — so
it stays available even when the export guard refuses the source codec.

### Marking segments

The position bar is a single one, with segments drawn on top of it. Mark them with the editor
buttons ("Mark start" / "Mark end"), by typing the times in `MM:SS.mmm`, or with the keyboard.

Each segment in the list shows as `start → end (Duration: MM:SS.mmm)`, with a button that
**plays only that segment** — seeks to the start, plays and stops by itself at the end — and
another that removes it. Previewing is there to check the cut before exporting, and it really
does stop at the marked instant: what stops it is the same presented-frame clock that moves
the bar (`requestVideoFrameCallback`), not a timer.

In the Frame Extractor the export controls sit right **below** the segment list, always visible
— the list scrolls inside its own box, and the export button does not scroll away with it.

## Keyboard shortcuts

These apply in both tools with a timeline (Frame Extractor and TextArt), and are **entirely
inert during an export** — an arrow key in the middle of the work cannot ruin it.

| Key | Action |
|---|---|
| `←` / `→` | previous / next frame (pauses the video first) |
| `Space` | play / pause |
| `M` | marks the start; with the start already marked, closes the segment |
| `I` / `O` | marks start / end at the current position |
| `Home` / `End` | go to the beginning / to the end |

With focus in a text field the shortcuts do not fire, except `←` and `→` over the position bar
itself — which is where the user's hand usually is while hunting for a segment.

CropLab has its own, since it has no video to step through:

| Key | Action |
|---|---|
| `←` `→` `↑` `↓` | nudges the selection by 1 px (10 px with `Shift`) |
| `Ctrl`/`Cmd` + `Z` | undoes the selection change (a drag counts as one entry) |

Besides the transport buttons (play/pause, reverse, ±1 frame, mute), the player exposes the
current time and an **fps selector** — detected from the source, and adjustable when the
detection does not match.

## CropLab

The selection is drawn over the image with the mouse, the resize handles or touch, with a
rule-of-thirds grid to guide the framing.

- **Aspect presets**: 9:16, 4:5, 1:1 and 16:9, applied around the current center of the
  selection.
- **Output size**: exact width and height, or the 25% / 50% / 75% / 100% scale presets applied
  to the cropped region.
- **Image adjustments**: brightness, contrast and saturation (0–200%), applied both to the
  preview and to the downloaded file, with a reset button.
- **Storyboard**: each crop can be added to a gallery that survives changing images. Check what
  you want and download a single file with the images side by side.

## TextArt

Text, emoji and image overlays over a photo or a video, each with position, rotation, opacity
and scale, arranged in a layer list.

- **Editing on canvas**: drag to move, handles to resize and rotate, and snap guides for the
  canvas center, the canvas edges and alignment with other overlays.
- **Animation**: fade in, fade out or blink, declared as "from second X to second Y" (blink
  takes a cycle instead). The editor writes to the same animation model used by the export.
- **Vertical 9:16 background**: centers the video on a vertical canvas with a blurred
  background, for video only.
- **Save frame**: the current canvas as PNG or JPEG, without the selection box.
- **Still images have a timeline too**: an image has no duration of its own, so you declare one
  ("Duration (s)") and mark segments over it exactly like a video. Exporting produces a real
  video of that length, with the animation running.

## Passing media between tools

The tools talk to each other without going through disk:

- Frame Extractor → **Send to CropLab / TextArt** sends the selected frame.
- Frame Extractor → **Use in TextArt** sends the video *and* the segments already marked.
- CropLab → **Send crop to TextArt**, or add it to the storyboard.
- The asset bin opens any session item in any compatible tool.

TextArt saves overlays and segments automatically (IndexedDB) and restores them when the same
media is reopened.

## Structure

```
src/
  app/            layout, routes, theme, asset bin
  features/
    frame-extractor/
    crop-lab/
    text-art/
  shared/
    player/       unified player: controller, surface, transport,
                  single bar, shortcuts and segments slice
    export/       offline export core (no React)
    components/   hooks/  stores/  services/  utils/
  test/           quality checkers and test utilities
e2e/              Playwright + generation of the deterministic fixtures
```

`shared/player` is used by both the Frame Extractor and TextArt; the difference between the two
is configuration, not code. `shared/export` does not depend on React and is tested against
synthetic sources.

## Documentation

The documents below are written in Portuguese.

| File | Contents |
|---|---|
| [DECISOES-TECNICAS.md](DECISOES-TECNICAS.md) | why each structural choice was made, and what was discarded |
| [TASKS.md](TASKS.md) | the current cycle: offline export, unified player, interface adjustments, and the planned spatial crop on export |
| [ANALISE-FUNCIONALIDADES.md](ANALISE-FUNCIONALIDADES.md) | portrait of the three standalone HTML files the app grew out of |
| [SUGESTOES-FUNCIONALIDADES.md](SUGESTOES-FUNCIONALIDADES.md) | ideas not implemented yet |
| [TASKS_OLD01.md](TASKS_OLD01.md) / [DECISOES-TECNICAS_OLD01.md](DECISOES-TECNICAS_OLD01.md) | previous cycle (migrating the HTML files to React) |
