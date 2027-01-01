/**
 * The picture of Clay Cup: one canvas, one light, one ground at a time. It follows a match and never changes it, apart
 * from handing it taps and drags. It draws only while something moves. See README.md for the parts and for new grounds.
 */
import { DataTexture, PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import type { Cell, GameId, Match, MatchView, Side, Stage, Subject } from '../contract.ts'
import { loadTexture } from './assets.ts'
import { fit } from './camera.ts'
import { Cast, LIFT, type Puppet } from './cast.ts'
import { clamp, easeInOut, held12 } from './clock.ts'
import { GROUNDS, type Ground, type Shared } from './ground.ts'
import { createHelp, type Help } from './help.ts'
import { listen } from './input.ts'
import { colors } from './kit.ts'
import { draw } from './picture.ts'
import { createMarks, createShades, MARK } from './quads.ts'
import { Quality } from './quality.ts'
import { look, setLight } from './shade.ts'
import { createTroupe, type Troupe } from './troupe.ts'
import type { Workshop } from './workshop.ts'

type View = Parameters<Stage['look']>[0]
type Shot = { position: Vector3; target: Vector3; angle: number }

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }), quality = new Quality()
  renderer.setClearColor('#2b2530', 1); renderer.info.autoReset = true
  const scene = new Scene(), camera = new PerspectiveCamera(), shades = createShades(56), marks = createMarks(96), white = new DataTexture(new Uint8Array([255, 255, 128, 255]), 1, 1); white.needsUpdate = true; look.uLightMap.value = white
  shades.mesh.visible = marks.mesh.visible = false; scene.add(shades.mesh, marks.mesh)
  let gone = false, lost = false, width = 1, height = 1
  let ground: Ground | null = null, troupe: Troupe | null = null, cast: Cast | null = null, sides: Side[] = [], fine = 1
  let help: Help | null = null, workshop: Workshop | null = null, asked = 0, at: View = 'play', match: Match | null = null, view: MatchView | null = null, won: Cell[] = []
  const settings = { reducedMotion: false, quality: 'auto' as Stage['settings']['quality'], flip: false }

  /* ---------- Files that every place needs ---------- */
  let sharedNow: Promise<Shared> | null = null
  const shared = () => (sharedNow ??= Promise.all([loadTexture('textures/clay.webp', { repeat: true, sharp: 4 }), loadTexture('textures/asphalt.webp', { repeat: true, sharp: 4 }), loadTexture('textures/emblems.webp')]).then(([clay, asphalt, emblems]) => { const s = { clay, asphalt, emblems }; if (gone) for (const t of Object.values(s)) t.dispose(); return s }, (e) => { sharedNow = null; throw e }))

  /* ---------- Camera ---------- */
  const shot: Shot = { position: new Vector3(0, 20, 12), target: new Vector3(), angle: 11 }, goal: Shot = { position: new Vector3(0, 20, 12), target: new Vector3(), angle: 11 }, start: Shot = { position: new Vector3(), target: new Vector3(), angle: 11 }; let flight = 1
  const inMenu = () => at === 'title' || at === 'shelf' || at === 'setup'
  function aim(jump: boolean) {
    if (inMenu() && workshop) { const v = workshop.view(at as 'title' | 'shelf' | 'setup', width / height); goal.position.copy(v.position); goal.target.copy(v.target); goal.angle = v.angle }
    else if (ground) {
      const f = ground.frame, v = fit(camera, at === 'over' ? { ...f, pitch: f.pitch - 7, fill: Math.min(f.fill + 0.02, 0.95) } : f, width / height); goal.position.copy(v.position); goal.target.copy(v.target); goal.angle = f.angle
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
  const spot = new Vector3(); let near: Cell | null = null, touching: { cell: Cell | null; grabbed: boolean; finger: boolean; rushed: boolean } | null = null
  function mark(kind: number, cell: Cell, power = 1, size = 1) { if (!cast || !ground) return; cast.at(cell, spot); marks.put(kind, spot.x, 0, spot.z, ground.size * size, power, cell) }
  /** True when a mark moves by itself. */
  function paintMarks(): boolean {
    marks.clear(); let alive = false
    if (view && ground && cast) {
      const quiet = !view.busy && !view.explain
      if (quiet) for (const c of view.last) mark(MARK.last, c, 0.9)
      if (view.explain) { for (const n of view.explain.now ?? []) for (const c of n.cells) mark(MARK.hint, c, 0.9); for (const m of view.explain.moves) { mark(MARK.see, m.path[m.path.length - 1]); for (const c of m.capture ?? []) mark(MARK.warn, c, 0.8) } alive = true }
      else if (!view.busy && view.held !== null) { for (const t of view.to) mark(t.capture ? MARK.take : MARK.to, t.cell, 1, t.cell === near ? 1.16 : 1); alive = view.to.length > 0 }
      else if (quiet && !view.thinking && view.mode !== 'over') for (const c of view.from) mark(MARK.from, c, 1)
      if (view.hint && !view.busy) { for (const c of view.hint.path) mark(MARK.hint, c); alive = true }
      if (view.warning) { for (const c of view.warning.cells) mark(MARK.warn, c); alive = true }
      for (const c of won) { mark(MARK.win, c); alive = true }
    }
    marks.done(); return alive
  }

  /* ---------- A piece acts out its moves ---------- */
  const a = new Vector3(), b = new Vector3()
  function act(p: Puppet, time: number): boolean {
    const e = view?.explain; if (!e || !e.moves.length || p.cell !== e.moves[0].path[0] || p.led) return false
    const long = (m: (typeof e.moves)[number]) => (m.path.length - 1) * 0.55 + 0.9, all = e.moves.reduce((s, m) => s + long(m), 0); let t = (time - explained) % (all + 0.5)
    for (const m of e.moves) {
      const l = long(m); if (t > l) { t -= l; continue }
      const legs = m.path.length - 1, out = clamp(t / 0.55, 0, legs), i = Math.min(Math.floor(out), legs - 1), k = out - i, home = clamp((t - legs * 0.55 - 0.45) / 0.35), high = m.capture?.length ? 0.95 : 0.42
      cast!.at(m.path[i], a); cast!.at(m.path[i + 1], b); p.pos.lerpVectors(a, b, easeInOut(clamp(k / 0.9))); p.pos.y = high * Math.sin(Math.PI * k); if (home > 0) { p.pos.lerpVectors(b, cast!.at(m.path[0], a), easeInOut(home)); p.pos.y = 0.3 * Math.sin(Math.PI * home) }
      p.flat = 1; p.lean = [0.1 * Math.sin(held12(t) * 9), 0]; return true
    }
    p.pos.copy(p.base); p.flat = 1; p.lean = [0, 0]; return true
  }
  let explained = 0

  /* ---------- Loop: only while something moves ---------- */
  let ticket = 0, last = 0, drawn = 0, dirty = true, fps = 60, calls = 0, triangles = 0
  function wake() { dirty = true; if (!ticket && !gone && !lost) { last = 0; ticket = requestAnimationFrame(frame) } }
  function frame(now: number) {
    ticket = 0; if (gone || lost) return
    const real = last ? now - last : 16, dt = Math.min(real / 1000, 0.05); last = now
    const fresh = dirty; dirty = false; let fast = false, slow = false
    if (!inMenu() && cast && ground && troupe) { cast.step(dt, act); fast = cast.moving || !!touching?.grabbed; if (help?.step(cast.time)) { if (view?.hint) fast = true; else slow = true } slow = paintMarks() || slow; look.uTime.value = settings.reducedMotion ? 0 : cast.time }
    else if (inMenu() && workshop) { const w = workshop.step(dt, settings.reducedMotion); if (w === 'fast') fast = true; else if (w === 'slow') slow = true }
    if (film(dt)) fast = true
    // Quiet marks need only 15 pictures per second.
    if (fast || fresh || now - drawn > 64) { const gap = now - drawn; drawn = now; paint(); if (fast && gap < 250) { fps += (1000 / Math.max(gap, 1) - fps) * 0.08; if (!fresh && quality.frame(gap)) resize() } }
    if ((fast || slow || dirty) && !ticket) ticket = requestAnimationFrame(frame)
  }
  function paint() {
    const menu = inMenu()
    if (ground) ground.root.visible = !menu; if (troupe) troupe.root.visible = !menu; if (help) help.root.visible = !menu; if (workshop) workshop.root.visible = menu
    if (!menu && cast && troupe) { troupe.draw(cast.actors()); shades.clear(); cast.shade(shades); shades.done() } else if (menu && workshop) { shades.clear(); workshop.shade(shades); shades.done(); marks.clear(); marks.done() }
    renderer.render(scene, camera); calls = renderer.info.render.calls; triangles = renderer.info.render.triangles
  }
  function dress() {
    const place = inMenu() ? workshop : ground; if (!place) return
    setLight(place.light); look.uLightMap.value = place.baked; look.uField.value.set(...place.field); const f: [number, number, number, number] = inMenu() && workshop ? workshop.focus : [0, 0, 5.4, 12]; look.uFocus.value.set(...f)
  }
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, changed = w !== width || h !== height; width = w; height = h
    const ratio = quality.ratio(w, h); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); look.uPixel.value.set(1 / (w * ratio), 1 / (h * ratio))
    if (changed) aim(true); wake()
  }

  /* ---------- Following the match ---------- */
  const benched = () => view?.mode !== 'lesson' && !view?.lesson
  function build(next: Side[]) { if (!ground || !sharedValue) return; troupe?.dispose(); if (troupe) scene.remove(troupe.root); sides = next.map((s) => ({ ...s })); fine = quality.fine; troupe = createTroupe(ground.pieces, sides.map(colors), sharedValue, fine, 64); scene.add(troupe.root) }
  let sharedValue: Shared | null = null
  function show(next: MatchView, first: boolean) {
    const before = view; view = next; if (!cast || !ground) return
    if (next.seats.some((s, i) => s.club !== sides[i]?.club || s.away !== sides[i]?.away)) build(next.seats.map(({ club, away }) => ({ club, away })))
    if (!next.busy) cast.sync(next.pieces, first, benched())
    won = next.mode === 'over' ? next.result?.cells ?? [] : []
    cast.hold(next.busy ? null : next.held); cast.worry(next.warning?.cells ?? [])
    if (next.held === null) near = null
    if (next.explain !== before?.explain || first) { explained = cast.time; help?.arrows((next.explain?.moves ?? []).map((m) => ({ stops: m.path.map((c) => cast!.at(c)), take: !!m.capture?.length }))) }
    help?.hand(next.hint && !next.busy ? next.hint.path.map((c) => cast!.at(c)) : null); wake()
  }

  /* ---------- Touch ---------- */
  const ray = new Raycaster(), plane = new Plane(new Vector3(0, 1, 0), 0), point = new Vector3()
  function floorAt(x: number, y: number, high: number): Vector3 | null { ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera); plane.constant = -high; return ray.ray.intersectPlane(plane, point) }
  function closest(p: Vector3, cells: Iterable<Cell>, most: number): Cell | null { let best: Cell | null = null, d = most; for (const c of cells) { cast!.at(c, a); const e = Math.hypot(a.x - p.x, a.z - p.z); if (e < d) { d = e; best = c } } return best }
  const ready = () => !!(match && view && cast && ground && !inMenu())
  const targets = () => view!.to.map((t) => t.cell)
  const unlisten = listen(canvas, {
    down(x, y, finger) {
      if (!ready()) return
      if (cast!.line.busy || view!.busy) { cast!.rush(); wake(); const p = floorAt(x, y, 0.15); touching = { cell: null, grabbed: false, finger, rushed: true }; if (view!.lesson?.state === 'show') match!.tap(p && closest(p, ground!.cells, 0.8)); return }
      const p = floorAt(x, y, 0.15), cell = p && closest(p, ground!.cells, 0.75)
      touching = { cell, grabbed: false, finger, rushed: false }
      if (cell !== null && view!.mode !== 'help' && !view!.explain) touching.grabbed = match!.grab(cell)
      wake()
    },
    move(x, y, far) {
      if (!touching?.grabbed || !far || !ready() || view!.held === null) return
      const p = cast!.puppets.get(view!.held), to = floorAt(x, y, LIFT); if (!p || !to) return
      // The piece stays visible above a finger.
      if (touching.finger) to.z -= 0.34
      const h = ground!.frame.half; (p.drag ??= new Vector3()).set(clamp(to.x, -h[0] - 1, h[0] + 1), 0, clamp(to.z, -h[1] - 0.6, h[1] + 0.4)); near = closest(p.drag, targets(), 1.5); wake()
    },
    up(x, y, far) {
      const t = touching; touching = null; if (!t || t.rushed || !ready()) return
      if (far && t.grabbed) { const p = view!.held === null ? null : cast!.puppets.get(view!.held); near = null; match!.drop(p?.drag ? closest(p.drag, targets(), 1.5) : null); wake(); return }
      const p = floorAt(x, y, 0.15); let cell = p && closest(p, ground!.cells, 0.75)
      // A tap beside a target still counts, unless it is clearly on another piece that can move.
      if (p && view!.held !== null && !view!.explain && view!.mode !== 'help' && !(cell !== null && (view!.from.includes(cell) || cell === cast!.puppets.get(view!.held)?.cell))) cell = closest(p, targets(), 1.1) ?? cell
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

  const pictures = new Map<string, Promise<string>>(); let queue: Promise<unknown> = Promise.resolve()
  const stage: Stage = {
    async open(game: GameId, next: Side[], onProgress?: (part: number) => void) {
      const load = GROUNDS[game]; if (!load) throw new Error(`There is no ground for ${game}`)
      const mine = ++asked; onProgress?.(0.05)
      const [s, module] = await Promise.all([shared(), load()]); if (gone || mine !== asked) return; onProgress?.(0.4); sharedValue = s
      help ??= await createHelp(s); if (gone || mine !== asked) { if (gone) { help?.dispose(); help = null } return } if (!help.root.parent) scene.add(help.root)
      if (ground?.id !== game) { const g = await module.open(s); if (gone || mine !== asked) { g.dispose(); return } shut(); ground = g; scene.add(g.root) }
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
        else if (e.type === 'over') won = e.result.cells ?? []
        wake()
      })
      return () => { off(); if (match === m) { match = null; touching = null } }
    },
    look(next) {
      const was = inMenu(); at = next
      if (inMenu() && !workshop) { void shared().then((s) => { sharedValue = s; return import('./workshop.ts').then((w) => w.createWorkshop(s)) }).then((w) => { if (gone || workshop) { w.dispose(); return } workshop = w; scene.add(w.root); if (inMenu()) { dress(); aim(true); film(0); warm(); dress() } else w.root.visible = false; wake() }, (e) => console.error(e)) }
      dress(); aim(was !== inMenu()); wake()
    },
    picture(subject: Subject, size: number) {
      const key = `${size} ${JSON.stringify(subject)}`, old = pictures.get(key); if (old) return old
      // One after the other, with a pause for the screen in between.
      const made = queue.then(shared).then(async (s) => { await new Promise((r) => setTimeout(r, 0)); if (gone) throw new Error('The stage is closed'); const p = await draw(renderer, s, white, subject, size); dirty = true; return p })
      queue = made.catch(() => pictures.delete(key)); pictures.set(key, made); return made
    },
    onSound: null, settings: settings as Stage['settings'],
    stats: () => ({ fps: Math.round(fps), calls, triangles, quality: quality.scale < 1 ? `${quality.step} ${quality.scale.toFixed(2)}` : quality.step }),
    dispose() {
      if (gone) return; gone = true; cancelAnimationFrame(ticket); unlisten(); watch.disconnect(); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); document.removeEventListener('visibilitychange', onShow)
      shut(); workshop?.dispose(); workshop = null; help?.dispose(); help = null; shades.dispose(); marks.dispose(); white.dispose(); if (sharedValue) for (const t of Object.values(sharedValue)) { t.dispose(); (t.image as ImageBitmap | null)?.close?.() } look.uLightMap.value = null; pictures.clear(); match = null; view = null; renderer.dispose()
    },
  }
  // A change of a setting is seen at once.
  Object.defineProperty(stage, 'settings', { enumerable: true, get: () => live, set: (v: Stage['settings']) => Object.assign(live, v) })
  const live = new Proxy(settings, { set(o, k, v) { if (o[k as keyof typeof o] === v) return true; Reflect.set(o, k, v); if (k === 'quality') { quality.want(v); if (ground && quality.fine !== fine && !view?.busy) build(sides); resize() } if (k === 'flip' && view) show(view, true); wake(); return true } })
  if (import.meta.env.DEV) Object.assign(window, { __stage: stage, __scene: { renderer, get cast() { return cast }, get view() { return view }, camera } })
  resize(); return stage
}
