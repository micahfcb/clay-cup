/** A flat stand-in for the real stage, for work on the screens. Not part of the app. */
import { club } from '../../clubs.ts'
import type { Match, MatchView, Side, Stage, Subject } from '../../contract.ts'

const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, s: Side, king = false) => {
  const k = club(s.club)[s.away ? 'away' : 'home']
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip()
  for (let i = -4; i < 5; i++) { g.fillStyle = i % 2 ? k.b : k.a; g.fillRect(x + (i * r) / 4, y - r, r / 4 + 1, 2 * r) }
  g.restore(); g.lineWidth = r * 0.12; g.strokeStyle = k.trim; g.beginPath(); g.arc(x, y, r * 0.92, 0, 7); g.stroke()
  if (king) { g.fillStyle = k.trim; g.beginPath(); g.arc(x, y, r * 0.35, 0, 7); g.fill() }
}
export function createStage(canvas: HTMLCanvasElement): Stage {
  const g = canvas.getContext('2d')!
  let view: MatchView | null = null, match: Match | null = null
  const box = () => { const s = innerHeight * 0.92; return { s, x: (innerWidth - s) / 2, y: (innerHeight - s) / 2, c: s / 8 } }
  const draw = () => {
    canvas.width = innerWidth; canvas.height = innerHeight
    const sky = g.createLinearGradient(0, 0, innerWidth, innerHeight); sky.addColorStop(0, '#c79a6b'); sky.addColorStop(1, '#55607c')
    g.fillStyle = sky; g.fillRect(0, 0, innerWidth, innerHeight)
    if (!view) return
    const b = box()
    for (let i = 0; i < 64; i++) { g.fillStyle = ((i >> 3) + i) % 2 ? '#4f4a48' : '#cbb694'; g.fillRect(b.x + (i % 8) * b.c, b.y + (i >> 3) * b.c, b.c, b.c) }
    const at = (c: number): [number, number] => [b.x + ((c % 8) + 0.5) * b.c, b.y + ((c >> 3) + 0.5) * b.c]
    for (const p of view.pieces) if (p.seat !== null) disc(g, at(p.cell)[0], at(p.cell)[1] - (p.id === view.held ? 10 : 0), b.c * 0.38, view.seats[p.seat], p.kind === 'king')
    g.strokeStyle = '#ffe9b0'; g.lineWidth = 4
    for (const t of view.to) { g.beginPath(); g.arc(...at(t.cell), b.c * 0.2, 0, 7); g.stroke() }
    for (const c of view.hint?.path ?? []) { g.strokeRect(at(c)[0] - b.c / 2, at(c)[1] - b.c / 2, b.c, b.c) }
  }
  canvas.addEventListener('pointerup', (e) => { const b = box(), c = Math.floor((e.clientX - b.x) / b.c), r = Math.floor((e.clientY - b.y) / b.c); match?.tap(c >= 0 && c < 8 && r >= 0 && r < 8 ? r * 8 + c : null) })
  addEventListener('resize', draw); draw()
  return {
    async open(_g, _s, on) { for (let i = 0; i <= 10; i++) { on?.(i / 10); await new Promise((r) => setTimeout(r, 30)) } },
    follow(m) { match = m; view = m.view; draw(); const off = m.on((e) => { if (e.type === 'view') { view = e.view; draw() } else if (e.type === 'steps') setTimeout(e.done, 250) }); return () => { off(); match = null; view = null; draw() } },
    look() { draw() },
    async picture(s: Subject, size) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d')!; if ('kind' in s) disc(x, size / 2, size / 2, size * 0.44, s.side, s.kind === 'king'); else { x.fillStyle = '#4f4a48'; x.fillRect(size * 0.1, size * 0.1, size * 0.8, size * 0.8) } return c.toDataURL() },
    onSound: null, settings: { reducedMotion: false, quality: 'auto', flip: false }, stats: () => ({ fps: 60, calls: 0, triangles: 0, quality: 'flat' }), dispose() {},
  }
}
