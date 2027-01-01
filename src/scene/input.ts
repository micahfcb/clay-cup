/** One finger or the mouse. Gives places in pixels. A second finger is ignored, and a lost touch is reported as cancel. */
export type Touch = { down(x: number, y: number, touch: boolean): void; move(x: number, y: number, far: boolean): void; up(x: number, y: number, far: boolean): void; cancel(): void }
/** A finger that moves less than this is a tap. */
const STILL = 11
export function listen(canvas: HTMLCanvasElement, on: Touch): () => void {
  let id: number | null = null, x0 = 0, y0 = 0, far = false
  const place = (e: PointerEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const down = (e: PointerEvent) => { if (id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return; e.preventDefault(); id = e.pointerId; far = false; [x0, y0] = place(e); try { canvas.setPointerCapture(id) } catch { /* the finger is already gone */ } on.down(x0, y0, e.pointerType !== 'mouse') }
  const move = (e: PointerEvent) => { if (e.pointerId !== id) return; const [x, y] = place(e); far ||= Math.hypot(x - x0, y - y0) > STILL; on.move(x, y, far) }
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = null; const [x, y] = place(e); on.up(x, y, far) }
  const cancel = (e?: Event) => { if (id === null || (e instanceof PointerEvent && e.pointerId !== id)) return; id = null; on.cancel() }
  const hide = () => { if (document.hidden) cancel() }, stop = (e: Event) => e.preventDefault()
  canvas.style.touchAction = 'none'; canvas.style.userSelect = 'none'; canvas.style.setProperty('-webkit-user-select', 'none')
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel); canvas.addEventListener('lostpointercapture', cancel); canvas.addEventListener('contextmenu', stop); window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', hide)
  return () => { canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel); canvas.removeEventListener('lostpointercapture', cancel); canvas.removeEventListener('contextmenu', stop); window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hide) }
}
