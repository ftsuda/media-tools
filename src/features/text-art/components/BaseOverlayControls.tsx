import { useTextArtStore } from '../store/textArtStore'
import type { Overlay, EnterAnimationType, LoopAnimationType, ExitAnimationType } from '../../../types'

interface Props {
  overlay: Overlay
  /** Lido no clique — não re-renderiza o formulário a cada quadro (DT-020). */
  getCurrentTime?: () => number
}

interface SliderRowProps {
  ariaLabel: string
  min: number
  max: number
  step?: number
  value: number
  unit?: string
  onChange: (val: number) => void
}

function SliderRow({ ariaLabel, min, max, step = 1, value, unit, onChange }: SliderRowProps) {
  function handleChange(raw: string) {
    const v = parseFloat(raw)
    if (!isNaN(v)) onChange(Math.min(max, Math.max(min, v)))
  }

  return (
    <div className="d-flex align-items-center gap-1">
      <input
        type="range"
        className="form-range flex-grow-1"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <input
        type="number"
        className="form-control form-control-sm text-end"
        style={{ width: 62 }}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={`${ariaLabel} valor numérico`}
        onChange={(e) => handleChange(e.target.value)}
      />
      {unit && <span className="small text-nowrap">{unit}</span>}
    </div>
  )
}

export function BaseOverlayControls({ overlay, getCurrentTime = () => 0 }: Props) {
  const updateOverlay = useTextArtStore((s) => s.updateOverlay)

  const strokeWidth = overlay.strokeWidth ?? 0
  const strokeColor = overlay.strokeColor ?? '#000000'
  const shadowBlur = overlay.shadowBlur ?? 5
  const shadowColor = overlay.shadowColor ?? '#000000'
  const shadowOffsetX = overlay.shadowOffsetX ?? 2
  const shadowOffsetY = overlay.shadowOffsetY ?? 2
  const enterType = overlay.animation?.enter?.type ?? 'none'
  const enterStartAt = overlay.animation?.enter?.startAt ?? 0
  const enterDuration = overlay.animation?.enter?.duration ?? 1
  const loopType = overlay.animation?.loop?.type ?? 'none'
  const loopDuration = overlay.animation?.loop?.duration ?? 1
  const exitType = overlay.animation?.exit?.type ?? 'none'
  const exitStartAt = overlay.animation?.exit?.startAt ?? 0
  const exitDuration = overlay.animation?.exit?.duration ?? 1

  function updAnim(patch: Partial<NonNullable<Overlay['animation']>>) {
    upd({ animation: { ...overlay.animation, ...patch } })
  }

  function upd(fields: Partial<Overlay>) {
    updateOverlay(overlay.id, fields)
  }

  return (
    <div className="d-flex flex-column gap-2">

      {/* Transparência */}
      <div>
        <p className="small text-secondary mb-1">Transparência</p>
        <SliderRow
          ariaLabel="Transparência"
          min={0}
          max={100}
          step={1}
          value={Math.round((1 - overlay.opacity) * 100)}
          unit="%"
          onChange={(v) => upd({ opacity: 1 - v / 100 })}
        />
      </div>

      {/* Borda */}
      <div className="border-top pt-2">
        <p className="small text-secondary mb-1">Borda</p>
        <div className="d-flex align-items-center gap-2">
          <div className="flex-grow-1">
            <SliderRow
              ariaLabel="Espessura da borda"
              min={0}
              max={20}
              step={1}
              value={strokeWidth}
              unit="px"
              onChange={(v) => upd({ strokeWidth: Math.round(v) })}
            />
          </div>
          <label className="d-flex align-items-center gap-1 small text-nowrap mb-0">
            Cor:
            <input
              type="color"
              className="form-control form-control-sm form-control-color"
              style={{ width: 36 }}
              value={strokeColor}
              aria-label="Cor da borda"
              onChange={(e) => upd({ strokeColor: e.target.value })}
            />
          </label>
        </div>
      </div>

      {/* Sombra */}
      <div className="border-top pt-2">
        <div className="d-flex align-items-center gap-2 mb-1">
          <p className="small text-secondary mb-0">Sombra</p>
          <label className="d-flex align-items-center gap-1 small mb-0 ms-auto">
            Cor:
            <input
              type="color"
              className="form-control form-control-sm form-control-color"
              style={{ width: 36 }}
              value={shadowColor}
              aria-label="Cor da sombra"
              onChange={(e) => upd({ shadowColor: e.target.value })}
            />
          </label>
        </div>
        <div className="d-flex flex-column gap-1">
          <div className="d-flex align-items-center gap-1">
            <span className="small text-nowrap" style={{ minWidth: 62 }}>Desfoque</span>
            <SliderRow
              ariaLabel="Desfoque da sombra"
              min={0}
              max={50}
              step={1}
              value={shadowBlur}
              unit="px"
              onChange={(v) => upd({ shadowBlur: Math.round(v) })}
            />
          </div>
          <div className="d-flex align-items-center gap-1">
            <span className="small text-nowrap" style={{ minWidth: 62 }}>Desloc. X</span>
            <SliderRow
              ariaLabel="Deslocamento horizontal da sombra"
              min={-50}
              max={50}
              step={1}
              value={shadowOffsetX}
              unit="px"
              onChange={(v) => upd({ shadowOffsetX: Math.round(v) })}
            />
          </div>
          <div className="d-flex align-items-center gap-1">
            <span className="small text-nowrap" style={{ minWidth: 62 }}>Desloc. Y</span>
            <SliderRow
              ariaLabel="Deslocamento vertical da sombra"
              min={-50}
              max={50}
              step={1}
              value={shadowOffsetY}
              unit="px"
              onChange={(v) => upd({ shadowOffsetY: Math.round(v) })}
            />
          </div>
        </div>
      </div>

      {/* Animações */}
      <div className="border-top pt-2">
        <p className="small text-secondary mb-1">Animações</p>
        <div className="d-flex flex-column gap-3">

          {/* Entrada */}
          <div>
            <p className="small text-secondary mb-1" style={{ fontSize: '0.75rem' }}>Entrada (uma vez)</p>
            <div className="d-flex flex-column gap-1">
              <select
                className="form-select form-select-sm"
                value={enterType}
                aria-label="Animação de entrada"
                onChange={(e) => {
                  const t = e.target.value as EnterAnimationType | 'none'
                  updAnim({ enter: t === 'none' ? undefined : { type: t, startAt: getCurrentTime(), duration: enterDuration } })
                }}
              >
                <option value="none">Nenhuma</option>
                <option value="fadeIn">Fade In</option>
                {overlay.type === 'text' && <option value="typewriter">Máquina de escrever</option>}
              </select>
              {enterType !== 'none' && (
                <>
                  <div className="d-flex align-items-center gap-1">
                    <span className="small text-nowrap" style={{ minWidth: 62 }}>Início</span>
                    <input
                      type="number"
                      className="form-control form-control-sm text-end"
                      style={{ width: 80 }}
                      min={0}
                      step={0.1}
                      value={enterStartAt}
                      aria-label="Segundo do vídeo em que a entrada começa"
                      onChange={(e) => {
                        const v = Math.max(0, parseFloat(e.target.value) || 0)
                        updAnim({ enter: { type: enterType as EnterAnimationType, startAt: v, duration: enterDuration } })
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      title="Usar instante atual do vídeo"
                      aria-label="Definir início da entrada como instante atual do vídeo"
                      onClick={() => updAnim({ enter: { type: enterType as EnterAnimationType, startAt: getCurrentTime(), duration: enterDuration } })}
                    >
                      <i className="fa-solid fa-crosshairs" aria-hidden="true" />
                    </button>
                    <span className="small text-nowrap">s</span>
                  </div>
                  <SliderRow
                    ariaLabel="Duração da animação de entrada"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={enterDuration}
                    unit="s"
                    onChange={(v) => updAnim({ enter: { type: enterType as EnterAnimationType, startAt: enterStartAt, duration: v } })}
                  />
                </>
              )}
            </div>
          </div>

          {/* Loop */}
          <div>
            <p className="small text-secondary mb-1" style={{ fontSize: '0.75rem' }}>Loop (repete)</p>
            <div className="d-flex flex-column gap-1">
              <select
                className="form-select form-select-sm"
                value={loopType}
                aria-label="Animação em loop"
                onChange={(e) => {
                  const t = e.target.value as LoopAnimationType | 'none'
                  updAnim({ loop: t === 'none' ? undefined : { type: t, duration: loopDuration } })
                }}
              >
                <option value="none">Nenhum</option>
                <option value="blink">Piscar</option>
              </select>
              {loopType !== 'none' && (
                <SliderRow
                  ariaLabel="Duração do ciclo de loop"
                  min={0.2}
                  max={5}
                  step={0.1}
                  value={loopDuration}
                  unit="s"
                  onChange={(v) => updAnim({ loop: { type: loopType as LoopAnimationType, duration: v } })}
                />
              )}
            </div>
          </div>

          {/* Saída */}
          <div>
            <p className="small text-secondary mb-1" style={{ fontSize: '0.75rem' }}>Saída (uma vez)</p>
            <div className="d-flex flex-column gap-1">
              <select
                className="form-select form-select-sm"
                value={exitType}
                aria-label="Animação de saída"
                onChange={(e) => {
                  const t = e.target.value as ExitAnimationType | 'none'
                  updAnim({ exit: t === 'none' ? undefined : { type: t, startAt: getCurrentTime(), duration: exitDuration } })
                }}
              >
                <option value="none">Nenhuma</option>
                <option value="fadeOut">Fade Out</option>
              </select>
              {exitType !== 'none' && (
                <>
                  <div className="d-flex align-items-center gap-1">
                    <span className="small text-nowrap" style={{ minWidth: 62 }}>Início</span>
                    <input
                      type="number"
                      className="form-control form-control-sm text-end"
                      style={{ width: 80 }}
                      min={0}
                      step={0.1}
                      value={exitStartAt}
                      aria-label="Segundo do vídeo em que a saída começa"
                      onChange={(e) => {
                        const v = Math.max(0, parseFloat(e.target.value) || 0)
                        updAnim({ exit: { type: exitType as ExitAnimationType, startAt: v, duration: exitDuration } })
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      title="Usar instante atual do vídeo"
                      aria-label="Definir início da saída como instante atual do vídeo"
                      onClick={() => updAnim({ exit: { type: exitType as ExitAnimationType, startAt: getCurrentTime(), duration: exitDuration } })}
                    >
                      <i className="fa-solid fa-crosshairs" aria-hidden="true" />
                    </button>
                    <span className="small text-nowrap">s</span>
                  </div>
                  <SliderRow
                    ariaLabel="Duração da animação de saída"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={exitDuration}
                    unit="s"
                    onChange={(v) => updAnim({ exit: { type: exitType as ExitAnimationType, startAt: exitStartAt, duration: v } })}
                  />
                </>
              )}
            </div>
          </div>

        </div>
      </div>

    </div>
  )
}
