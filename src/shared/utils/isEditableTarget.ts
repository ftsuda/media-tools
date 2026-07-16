/**
 * Indica se o alvo de um evento de teclado é um campo editável
 * (input, textarea, select ou contentEditable) — atalhos globais
 * devem ignorar teclas digitadas nesses elementos.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return true
  }
  return target.isContentEditable
}
