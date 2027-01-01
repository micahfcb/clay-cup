/**
 * The picture of Clay Cup: one canvas, one light, one ground at a time. It follows a match and never changes it, apart
 * from handing it taps and drags. It draws only while something moves. See README.md for the parts and for new grounds.
 */
import { DataTexture, PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import type { Ball, Cell, Dance, GameId, Match, MatchView, Side, Stage, Subject } from '../contract.ts'
import { loadTexture } from './assets.ts'
import { fit } from './camera.ts'
import { Cast, LIFT, type Puppet } from './cast.ts'
import { clamp, easeInOut, held12 } from './clock.ts'
import { loadGround, type Ground, type Shared } from './ground.ts'
import { createHelp, type Help } from './help.ts'
import { listen } from './input.ts'
import { colors } from './kit.ts'
import { draw } from './picture.ts'
import { createMarks, createShades, MARK } from './quads.ts'
import { Quality } from './quality.ts'
import { look, setLight } from './shade.ts'
import { createTroupe, type Troupe } from './troupe.ts'
import { createParty, type Party } from './looks.ts'
import type { Workshop } from './workshop.ts'

type View = Parameters<Stage['look']>[0]
type Shot = { position: Vector3; target: Vector3; angle: number }

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }), quality = new Quality()
  renderer.setClearColor('#2b2530', 1); renderer.info.autoReset = true
  const scene = new Scene(), camera = new PerspectiveCamera(), shades = createShades(104), marks = createMarks(96), white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1); white.needsUpdate = true; look.uLightMap.value = white
  shades.mesh.visible = marks.mesh.visible = false; scene.add(shades.mesh, marks.mesh)
  let gone = false, lost = false, width = 1, height = 1
  let ground: Ground | null = null, troupe: Troupe | null = null, cast: Cast | null = null, sides: Side[] = [], fine = 1
  let help: Help | null = null, workshop: Workshop | null = null, asked = 0, at: View = 'play', match: Match | null = null, view: MatchView | null = null, won: Cell[] = []
  const settings = { reducedMotion: false, quality: 'auto' as Stage['settings']['quality'], flip: false, /** The other set of pieces, for the next `open` and the next pictures. */ classic: false, ball: 'clay' as Ball, dance: 'hop' as Dance }

  /* ---------- Files that every place needs ---------- */
  let sharedNow: Promise<Shared> | null = null
  const shared = () => (sharedNow ??= Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]).then(([clay, asphalt, emblems]) => { const s = { clay, asphalt, emblems }; if (gone) for (const t of Object.values(s)) t.dispose(); return s }, (e) => { sharedNow = null; throw e }))

  /* ---------- Camera ---------- */
  const shot: Shot = { position: new Vector3(0, 20, 12), target: new Vector3(), angle: 11 }, goal: Shot = { position: new Vector3(0, 20, 12), target: new Vector3(), angle: 11 }, start: Shot = { position: new Vector3(), target: new Vector3(), angle: 11 }; let flight = 1
  /** The cup of a won run stands on the table until the next `look`. */
  let party: Party | null = null, parties = 0, seen: (() => void) | null = null
  function endParty() { parties++; seen?.(); seen = null; if (party) { scene.remove(party.root); party.dispose(); party = null } }
  const inMenu = () => !!party || at === 'title' || at === 'shelf' || at === 'setup'
  function aim(jump: boolean) {
    if (party) { const v = party.view(width / height); goal.position.copy(v.position); goal.target.copy(v.target); goal.angle = v.angle }
    else if (inMenu() && workshop) { const v = workshop.view(at as 'title' | 'shelf' | 'setup', width / height); goal.position.copy(v.position); goal.target.copy(v.target); goal.angle = v.angle }
    else if (ground) {
      const f = ground.frame, v = fit(camera, at === 'over' ? { ...f, pitch: f.pitch - (ground.standing ? 0 : 7), fill: f.fill - 0.03 } : f, width / height); goal.position.copy(v.position); goal.target.copy(v.target); goal.angle = f.angle
    } else return
    if (jump || settings.reducedMotion) { shot.position.copy(goal.position); shot.target.copy(goal.target); shot.angle = goal.angle; flight = 1 } else { start.position.copy(shot.position); start.target.copy(shot.target); start.angle = shot.angle; flight = 0 }
  }
  const away = new Vector3()
  function film(dt: number): boolean {
    if (flight < 1) { flight = Math.min(1, flight + dt / 0.9); const k = easeInOut(flight); shot.position.lerpVectors(start.position, goal.position, k); shot.target.lerpVectors(start.target, goal.target, k); shot.angle = start.angle + (goal.angle - start.angle) * k }
    camera.fov = shot.angle; camera.aspect = width / height; camera.near = inMenu() ? 0.5 : 4; camera.far = 90; camera.position.copy(shot.position); away.copy(shot.target)
    if (cast && !inMenu() && cast.push > 0) { const k = easeInOut(Math.min(1, Math.sin(Math.min(cast.push, 1) * Math.PI) * 1.05)); away.lerp(cast.focus, 0.1 * k); camera.position.sub(shot.target).multiplyScalar(1 - 0.05 * k).add(shot.target).addScaledVector(cast.focus, 0.1 * k).addScaledVector(shot.target, -0.1 * k) }
    camera.lookAt(away)
    if (cast && cast.shake > 0 && !inMenu()) { const s = cast.shake ** 2 * 0.012, t = cast.time * 18; camera.rotation.x += s * Math.sin(t * 1.3); camera.rotation.y += s * Math.sin(t * 1.7 + 2) }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return flight < 1
  }

  /* ---------- Marks on the board ---------- */
  /** The hint steps back while the question mark explains something. */
  const helps = (v: MatchView): v is MatchView & { hint: { path: Cell[] } } => !!v.hint && !v.busy && !v.explain && v.mode !== 'help'
  const spot = new Vector3(); let unsure: { cells: Cell[]; until: number } | null = null, near: Cell | null = null, touching: { cell: Cell | null; grabbed: boolean; finger: boolean; rushed: boolean; held: Cell | null } | null = null
  function mark(kind: number, cell: Cell, power = 1, size = 1) {
    if (!cast || !ground) return; const s = ground.standing, half = (ground.spot?.(cell) ?? ground.size) * size; cast.at(cell, spot)
    if (s) marks.put(kind, spot.x, spot.y + s.up, s.z, half, power, cell, true); else marks.put(kind, spot.x, ground.pose ? Math.max(spot.y, 0) : 0, spot.z, half, power, cell)
  }
  /** True when a mark moves by itself. */
  function paintMarks(): boolean {
    if (unsure && cast && cast.time > unsure.until) unsure = null
    marks.clear(); let alive = false; const lit = new Set<Cell>(), ring = (kind: number, c: Cell, power = 1) => { if (ground!.shines?.(c)) lit.add(c); else mark(kind, c, power) }
    if (view && ground && cast) {
      const quiet = !view.busy && !view.explain
      if (quiet) for (const c of view.last) mark(MARK.last, c, 0.9)
      if (view.explain) { for (const n of view.explain.now ?? []) for (const c of n.cells) mark(MARK.hint, c, 0.9); for (const m of view.explain.moves) { mark(MARK.see, m.path[m.path.length - 1]); for (const c of m.capture ?? []) mark(MARK.warn, c, 0.8) } alive = true }
      else if (!view.busy && view.held !== null) { for (const t of view.to) mark(t.capture ? MARK.take : MARK.to, t.cell, 1, unsure?.cells.includes(t.cell) ? 1 + 0.22 * Math.abs(Math.sin((unsure.until - cast.time) * 7)) : t.cell === near ? 1.16 : view.nudge ? 1 + 0.16 * Math.abs(Math.sin(cast.time * 3)) : 1); alive = view.to.length > 0 }
      else if (quiet && !view.thinking && view.mode !== 'over') for (const c of view.from) { ring(MARK.from, c); if (view.nudge) lit.add(c) }
      if (helps(view)) { for (const c of view.hint.path) ring(MARK.hint, c); alive = true }
      // Check: the king and what attacks it. That a piece must jump is already shown by the glow around it.
      if (view.alert?.rule === 'check' && !view.busy && !view.explain) { for (const c of view.alert.cells) mark(MARK.warn, c); alive = true }
      if (view.warning) { for (const c of view.warning.cells) mark(MARK.warn, c); alive = true }
      for (const c of won) { mark(MARK.win, c); alive = true }
    }
    marks.done(); if (cast) cast.beat = !!view?.nudge; if (cast && (lit.size !== cast.lit.size || [...lit].some((c) => !cast!.lit.has(c)))) { cast.lit = lit; alive = true } return alive
  }

  /* ---------- A piece acts out its moves ---------- */
  const a = new Vector3(), b = new Vector3()
  function act(p: Puppet, time: number): boolean {
    const e = view?.explain; if (!e || p.led) return false
    const moves = e.moves.filter((m) => m.path.length > 1), since = time - explained; if (!moves.length || p.cell !== moves[0].path[0]) return false
    if (ground!.sows) return sow(p, moves[0].path, since)
    // One of a pile acts for all.
    if (cast!.on(p.cell) !== p) return false
    const long = (m: (typeof moves)[number]) => (m.path.length - 1) * 0.55 + 0.9, all = moves.reduce((s, m) => s + long(m), 0); let t = since % (all + 0.5); p.flat = 1
    for (const m of moves) {
      const l = long(m); if (t > l) { t -= l; continue }
      const legs = m.path.length - 1, out = clamp(t / 0.55, 0, legs), i = Math.min(Math.floor(out), legs - 1), k = out - i, home = clamp((t - legs * 0.55 - 0.45) / 0.35), high = m.capture?.length ? 0.95 : 0.42, stop = (n: number, to: Vector3) => (n ? cast!.at(m.path[n], to) : to.copy(p.base))
      stop(i, a); stop(i + 1, b); p.pos.lerpVectors(a, b, easeInOut(clamp(k / 0.9))); p.pos.y += high * Math.sin(Math.PI * k); if (home > 0) { p.pos.lerpVectors(b, p.base, easeInOut(home)); p.pos.y += 0.3 * Math.sin(Math.PI * home) }
      p.lean = [p.tilt[0] + 0.1 * Math.sin(held12(t) * 9), p.tilt[1]]; return true
    }
    p.pos.copy(p.base); p.lean = [...p.tilt]; return true
  }
  /** All pieces of a cell leave, one for each stop, and come back together. */
  function sow(p: Puppet, path: Cell[], since: number): boolean {
    const heap = [...cast!.puppets.values()].filter((q) => q.cell === p.cell).sort((x, y) => y.base.y - x.base.y || y.id - x.id), n = heap.indexOf(p), last = Math.min(heap.length, path.length - 1); if (n >= last) return false
    const t = since % (last * 0.2 + 2.4), go = clamp((t - 0.3 - n * 0.2) / 0.4), back = clamp((t - last * 0.2 - 1.6) / 0.4); cast!.at(path[n + 1], b); b.y += p.base.y - cast!.at(p.cell, a).y
    p.pos.lerpVectors(p.base, b, easeInOut(go) * (1 - easeInOut(back))); p.pos.y += 0.9 * (Math.sin(Math.PI * go) + Math.sin(Math.PI * back)); p.flat = 1; return true
  }
  let explained = 0

  /* ---------- Loop: only while something moves ---------- */
  let ticket = 0, last = 0, drawn = 0, dirty = true, fps = 60, calls = 0, triangles = 0
  function wake() { dirty = true; if (!ticket && !gone && !lost) { last = 0; ticket = requestAnimationFrame(frame) } }
  function frame(now: number) {
    ticket = 0; if (gone || lost) return
    const real = last ? now - last : 16, dt = Math.min(real / 1000, 0.05); last = now
    const fresh = dirty; dirty = false; let fast = false, slow = false
    if (!inMenu() && cast && ground && troupe) { cast.step(dt, act); fast = cast.moving || !!touching?.grabbed; if (unsure) fast = true; if (help?.step(cast.time)) { if (view && helps(view)) fast = true; else slow = true } slow = paintMarks() || slow; const life = ground.step?.(cast.time, settings.reducedMotion); if (life === 'fast') fast = true; else if (life === 'slow') slow = true; look.uTime.value = settings.reducedMotion ? 0 : cast.time }
    else if (inMenu() && workshop) { const w = (party ?? workshop).step(dt, settings.reducedMotion); if (party) setLight(party.light(workshop.light)); if (w === 'fast') fast = true; else if (w === 'slow') slow = true }
    if (film(dt)) fast = true
    // Quiet marks need only 15 pictures per second.
    if (fast || fresh || now - drawn > 64) { const gap = now - drawn; drawn = now; paint(); if (fast && gap < 250) { fps += (1000 / Math.max(gap, 1) - fps) * 0.08; if (!fresh && quality.frame(gap)) resize() } }
    if ((fast || slow || dirty) && !ticket) ticket = requestAnimationFrame(frame)
  }
  function paint() {
    const menu = inMenu()
    if (ground) ground.root.visible = !menu; if (troupe) troupe.root.visible = !menu; if (help) help.root.visible = !menu; if (workshop) workshop.root.visible = menu
    if (!menu && cast && troupe) { troupe.draw(cast.actors()); shades.clear(); cast.shade(shades); shades.done() } else if (menu && workshop) { shades.clear(); workshop.shade(shades); party?.shade(shades); shades.done(); marks.clear(); marks.done() }
    renderer.render(scene, camera); calls = renderer.info.render.calls; triangles = renderer.info.render.triangles; seen?.(); seen = null
  }
  function dress() {
    const place = inMenu() ? workshop : ground; if (!place) return
    setLight(party && workshop ? party.light(workshop.light) : place.light); look.uLightMap.value = place.baked; look.uField.value.set(...place.field); const f: [number, number, number, number] = party ? party.focus : inMenu() && workshop ? workshop.focus : ground?.focus ?? [0, 0, 5.4, 12]; look.uFocus.value.set(...f)
  }
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, changed = w !== width || h !== height; width = w; height = h
    const ratio = quality.ratio(w, h); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); look.uPixel.value.set(1 / (w * ratio), 1 / (h * ratio))
    if (changed) aim(true); wake()
  }

  /* ---------- Following the match ---------- */
  /** Where help points at: the floor of a cell, or the middle of it on an upright board. */
  function lifted(c: Cell) { const v = cast!.at(c), s = ground!.standing; if (s) { v.y += s.up; v.z = s.z } return v }
  const benched = () => view?.mode !== 'lesson' && !view?.lesson
  function build(next: Side[]) { if (!ground || !sharedValue) return; troupe?.dispose(); if (troupe) scene.remove(troupe.root); sides = next.map((s) => ({ ...s })); fine = quality.fine; const kits = sides.map(colors); troupe = createTroupe(ground.pieces, kits, sharedValue, fine, 64, settings.ball); scene.add(troupe.root); ground.dress?.(kits, settings.flip) }
  let sharedValue: Shared | null = null
  function show(next: MatchView, first: boolean) {
    const before = view; view = next; if (!cast || !ground) return
    if (next.seats.some((s, i) => s.club !== sides[i]?.club || s.away !== sides[i]?.away)) build(next.seats.map(({ club, away }) => ({ club, away })))
    if (!next.busy) cast.sync(next.pieces, first, benched())
    won = next.mode === 'over' ? next.result?.cells ?? [] : []
    cast.hold(next.busy ? null : next.held); cast.worry(next.warning?.cells ?? [])
    if (next.held === null) near = null
    if (next.explain !== before?.explain || first) { explained = cast.time; help?.arrows((next.explain?.moves ?? []).map((m) => ({ stops: m.path.map((c) => lifted(c)), take: !!m.capture?.length })), !!ground.standing) }
    help?.hand(helps(next) ? next.hint.path.map((c) => lifted(c)) : null, !!ground.standing); wake()
  }

  /* ---------- Touch ---------- */
  const ray = new Raycaster(), plane = new Plane(new Vector3(0, 1, 0), 0), point = new Vector3()
  function aimRay(x: number, y: number) { ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera) }
  /** The place under the finger, at a height above the board or on the front of an upright one. */
  function floorAt(x: number, y: number, high: number): Vector3 | null { aimRay(x, y); const s = ground!.standing; plane.normal.set(0, s ? 0 : 1, s ? 1 : 0); plane.constant = s ? -s.z : -high; return ray.ray.intersectPlane(plane, point) }
  function closest(p: Vector3, cells: Iterable<Cell>, most: number): Cell | null { const s = ground!.standing; let best: Cell | null = null, d = most; for (const c of cells) { cast!.at(c, a); const e = s ? Math.hypot(a.x - p.x, a.y + s.up - p.y) : Math.hypot(a.x - p.x, a.z - p.z); if (e < d) { d = e; best = c } } return best }
  /** A tall figure is found by its head and not by the cell behind it. */
  function figureAt(x: number, y: number): Puppet | null {
    aimRay(x, y); let best: Puppet | null = null, d = Infinity
    for (const p of cast!.puppets.values()) { const body = ground!.pieces.body(p.kind), tall = body.height * p.size; if (tall < 0.6) continue; for (let i = 1; i <= 7; i++) { const h = p.pos.y + (tall * i) / 7, t = (h - ray.ray.origin.y) / ray.ray.direction.y; ray.ray.at(t, b); if (t < d && Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < body.radius * p.size) { d = t; best = p } } }
    return best
  }
  /** How far a finger is from a piece, in squares. `p`: its place on the floor. Counts from the middle, the body, the head, and weakly from the front edge. */
  function reach(q: Puppet, p: Vector3): number {
    const held = q.id === view!.held, tall = ground!.pieces.body(q.kind).height * q.size
    // A point of the piece, as it is seen on the floor.
    const from = (v: Vector3, high: number, front = 0) => { b.set(v.x, v.y + high, v.z + front).sub(camera.position); b.multiplyScalar((0.15 - camera.position.y) / b.y).add(camera.position); return Math.hypot(b.x - p.x, b.z - p.z) }
    if (tall <= 0.6) return Math.min(Math.hypot(q.base.x - p.x, q.base.z - p.z), held ? from(q.pos, tall / 2) : Infinity)
    const low = Math.min(from(q.base, 0.02), 3 * from(q.base, 0.02, 0.3))
    // The head of the lifted piece does not count, because it stands in front of the cell that it can go to.
    return held ? Math.min(low, from(q.pos, tall / 2)) : Math.min(low, from(q.base, tall / 2), from(q.base, tall * 0.88))
  }
  /** What a finger points at: the place, and the cell. What can move or be reached goes first, also behind a tall figure that cannot move. */
  function touched(x: number, y: number): { p: Vector3 | null; cell: Cell | null } {
    const g = ground!, v = view!, help = v.mode === 'help' || !!v.explain
    if (g.touch) {
      const figure = figureAt(x, y); if (figure) return { p: point.copy(figure.base), cell: figure.cell }
      const p = floorAt(x, y, 0.15); if (!p) return { p, cell: null }; const q = p.clone(); if (settings.flip && !g.standing) { q.x *= -1; q.z *= -1 } return { p, cell: g.touch(q, help || !(v.from.length + v.to.length) ? g.cells : [...v.from, ...targets()]) }
    }
    const p = floorAt(x, y, 0.15); if (!p) return { p, cell: null }
    const live = new Set(help ? [] : [...v.from, ...targets()]), own = v.held === null ? undefined : cast!.puppets.get(v.held)?.cell, full = new Map<Cell, number>(); if (own !== undefined) live.add(own)
    for (const q of cast!.puppets.values()) full.set(q.cell, Math.min(full.get(q.cell) ?? 9, reach(q, p)))
    const nearest = (cells: Iterable<Cell>, most: number) => { let best: Cell | null = null, d = most; for (const c of cells) { let e = full.get(c); if (e === undefined) { cast!.at(c, a); e = Math.hypot(a.x - p.x, a.z - p.z) + (help ? 0.15 : 0) } if (e < d) { d = e; best = c } } return best }
    return { p, cell: nearest(live, 0.6) ?? nearest(g.cells, 0.75) }
  }
  /** Targets whose edge is within 0.35 of a square. Two of them when neither is clearly nearer. */
  function beside(p: Vector3): Cell[] {
    const g = ground!, s = g.standing, near = targets().map((c) => { cast!.at(c, a); return { c, d: Math.max(Math.abs(a.x - p.x), s ? Math.abs(a.y + s.up - p.y) : Math.abs(a.z - p.z)) - (g.spot?.(c) ?? g.size) } }).filter((t) => t.d < 0.7 * g.size).sort((x, y) => x.d - y.d)
    return near.filter((t) => t.d - near[0].d < 0.15).slice(0, 2).map((t) => t.c)
  }
  const ready = () => !!(match && view && cast && ground && !inMenu())
  const targets = () => view!.to.map((t) => t.cell)
  const unlisten = listen(canvas, {
    down(x, y, finger) {
      if (!ready()) return
      if (cast!.line.busy || view!.busy) { cast!.rush(); wake(); touching = { cell: null, grabbed: false, finger, rushed: true, held: null }; if (view!.lesson?.state === 'show') match!.tap(touched(x, y).cell); return }
      const { p, cell } = touched(x, y), held = view!.held === null ? undefined : cast!.puppets.get(view!.held)
      touching = { cell, grabbed: false, finger, rushed: false, held: p && held && reach(held, p) < 0.5 ? held.cell : null }
      if (cell !== null && view!.mode !== 'help' && !view!.explain && !targets().includes(cell)) touching.grabbed = match!.grab(cell)
      wake()
    },
    move(x, y, far) {
      // The lifted piece can also be dragged by its head, which lies over a target.
      if (touching && !touching.grabbed && far && touching.held !== null && ready()) { touching.grabbed = match!.grab(touching.held); touching.held = null }
      if (!touching?.grabbed || !far || !ready() || view!.held === null) return
      const p = cast!.puppets.get(view!.held), to = floorAt(x, y, LIFT); if (!p || !to) return
      // The piece stays visible above a finger.
      if (touching.finger) to.z -= 0.34
      const h = ground!.frame.half; (p.drag ??= new Vector3()).set(clamp(to.x, -h[0] - 1, h[0] + 1), 0, clamp(to.z, -h[1] - 0.6, h[1] + 0.4)); near = closest(p.drag, targets(), 1.5); wake()
    },
    up(x, y, far) {
      const t = touching; touching = null; if (!t || t.rushed || !ready()) return
      if (far && t.grabbed) { const p = view!.held === null ? null : cast!.puppets.get(view!.held); near = null; match!.drop(p?.drag ? closest(p.drag, targets(), 1.5) : null); wake(); return }
      const hit = touched(x, y), p = hit.p; let cell = hit.cell
      // A tap beside a target still counts, when it is near its edge and only one is near.
      if (p && view!.held !== null && !view!.explain && view!.mode !== 'help' && !(cell !== null && (view!.from.includes(cell) || cell === cast!.puppets.get(view!.held)?.cell || targets().includes(cell)))) {
        const near = beside(p); if (near.length > 1) { const own = cast!.puppets.get(view!.held); if (own) cast!.refuse(own.cell); unsure = { cells: near, until: cast!.time + 0.9 }; wake(); return }
        cell = near[0] ?? cell
      }
      match!.tap(cell); wake()
    },
    cancel() { const t = touching; touching = null; near = null; if (t?.grabbed && ready()) match!.drop(null); wake() },
  })

  /* ---------- Page and graphics card ---------- */
  const watch = new ResizeObserver(resize); watch.observe(canvas)
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(ticket); ticket = 0 }, onBack = () => { lost = false; dress(); resize() }, onShow = () => { if (!document.hidden) wake() }
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack); document.addEventListener('visibilitychange', onShow)

  function shut() {
    if (troupe) { scene.remove(troupe.root); troupe.dispose() } if (ground) { scene.remove(ground.root); ground.dispose() }
    troupe = null; ground = null; cast = null; view = null; won = []
  }
  /** Draws everything once into a tiny picture, so that nothing is prepared during play. */
  function warm() {
    const seen: [{ visible: boolean }, boolean][] = []; scene.traverse((o) => { seen.push([o, o.visible]); o.visible = true }); if (workshop && !inMenu()) workshop.root.visible = false; if (ground && inMenu()) ground.root.visible = false
    renderer.compile(scene, camera); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.render(scene, camera); renderer.setScissorTest(false); for (const [o, v] of seen) o.visible = v
  }

  let tableNow: Promise<Workshop> | null = null
  /** The workshop table, loaded once. */
  const setTable = () => (tableNow ??= shared().then(async (s) => { sharedValue = s; const w = await (await import('./workshop.ts')).createWorkshop(s); if (gone) w.dispose(); else { workshop = w; w.root.visible = false; scene.add(w.root) } return w }).catch((e) => { tableNow = null; throw e }))
  const pictures = new Map<string, Promise<string>>(); let queue: Promise<unknown> = Promise.resolve()
  const stage: Stage = {
    async open(game: GameId, next: Side[], onProgress?: (part: number) => void) {
      const mine = ++asked; onProgress?.(0.05)
      const [s, module] = await Promise.all([shared(), loadGround(game, settings.classic)]); if (gone || mine !== asked) return; onProgress?.(0.4); sharedValue = s
      help ??= await createHelp(s); if (gone || mine !== asked) { if (gone) { help?.dispose(); help = null } return } if (!help.root.parent) scene.add(help.root)
      if (ground?.id !== game) { const g = await module.open(s); if (gone || mine !== asked) { g.dispose(); return } shut(); ground = g; scene.add(g.root) }
      ground.pieces = module.pieces
      onProgress?.(0.8); cast = new Cast(ground, () => settings.flip, () => settings.reducedMotion); cast.sound = (cue) => stage.onSound?.(cue); build(next); won = []; view = null; help.arrows([]); help.hand(null)
      for (const t of [s.clay, s.asphalt, s.emblems, ground.baked]) renderer.initTexture(t)
      troupe!.draw([]); dress(); aim(true); film(0); warm(); dress(); if (match) show(match.view, true); wake(); onProgress?.(1)
    },
    follow(m) {
      match = m; touching = null; won = []; if (cast) { cast.captures = 0; cast.balls = []; cast.dents = [] } show(m.view, true)
      const off = m.on((e) => {
        if (match !== m) return
        if (e.type === 'view') show(e.view, false)
        else if (e.type === 'steps') { if (cast) cast.play(e.steps, e.done, { line: (cells) => { won = cells } }); else e.done() }
        else if (e.type === 'refuse') cast?.refuse(e.cell)
        else if (e.type === 'turn') cast?.age()
        else if (e.type === 'over') { won = e.result.cells ?? []; const winners = e.result.winners.filter((s) => m.view.seats[s]?.player === 'person'); if (winners.length) cast?.cheer(winners, settings.dance) }
        wake()
      })
      return () => { off(); if (match === m) { match = null; touching = null } }
    },
    look(next) {
      const was = inMenu(), feast = !!party; endParty(); at = next
      if (inMenu() && !workshop) { void setTable().then((w) => { if (gone) return; if (inMenu()) { dress(); aim(true); film(0); warm(); dress() } else w.root.visible = false; wake() }, (e) => console.error(e)) }
      dress(); aim(feast || was !== inMenu()); wake()
    },
    async celebrate(club, level = 1) {
      endParty(); const mine = parties; await setTable(); if (gone || mine !== parties || !sharedValue) return
      const p = await createParty(sharedValue, club, level, quality.fine); if (gone || mine !== parties) { p.dispose(); return }
      party = p; scene.add(p.root); dress(); aim(true); film(0); warm(); dress(); await new Promise<void>((done) => { seen = done; wake() })
    },
    picture(subject: Subject, size: number) {
      const classic = settings.classic, ball = settings.ball, key = `${size} ${classic} ${'board' in subject ? ball : ''} ${JSON.stringify(subject)}`, old = pictures.get(key); if (old) return old
      // One after the other, with a pause for the screen in between.
      const made = queue.then(shared).then(async (s) => { await new Promise((r) => setTimeout(r, 0)); if (gone) throw new Error('The stage is closed'); const p = await draw(renderer, s, white, subject, size, classic, ball); dirty = true; return p })
      queue = made.catch(() => pictures.delete(key)); pictures.set(key, made); return made
    },
    onSound: null, settings: settings as Stage['settings'],
    stats: () => ({ fps: Math.round(fps), calls, triangles, quality: quality.scale < 1 ? `${quality.step} ${quality.scale.toFixed(2)}` : quality.step }),
    dispose() {
      if (gone) return; gone = true; cancelAnimationFrame(ticket); unlisten(); watch.disconnect(); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); document.removeEventListener('visibilitychange', onShow)
      endParty(); shut(); workshop?.dispose(); workshop = null; help?.dispose(); help = null; shades.dispose(); marks.dispose(); white.dispose(); if (sharedValue) for (const t of Object.values(sharedValue)) { t.dispose(); (t.image as ImageBitmap | null)?.close?.() } look.uLightMap.value = null; pictures.clear(); match = null; view = null; renderer.dispose()
    },
  }
  // A change of a setting is seen at once.
  Object.defineProperty(stage, 'settings', { enumerable: true, get: () => live, set: (v: Stage['settings']) => Object.assign(live, v) })
  const live = new Proxy(settings, { set(o, k, v) { if (o[k as keyof typeof o] === v) return true; Reflect.set(o, k, v); if (k === 'quality') { quality.want(v); if (ground && quality.fine !== fine && !view?.busy) build(sides); resize() } if (k === 'ball' && ground && !view?.busy) build(sides); if (k === 'flip' && ground) { ground.dress?.(sides.map(colors), settings.flip); if (view) show(view, true) }; wake(); return true } })
  if (import.meta.env.DEV) Object.assign(window, { __stage: stage, __scene: { renderer, get cast() { return cast }, get view() { return view }, camera } })
  resize(); return stage
}
