# The picture

`createStage(canvas)` in `index.ts` gives the `Stage` of `src/contract.ts`. It follows a match and never changes it, apart from handing it taps and drags. It draws only while something moves.

| File | Holds |
| --- | --- |
| `index.ts` | Camera, marks, touch to cell, loop, opening and closing |
| `cast.ts`, `clock.ts` | The pieces as actors: lift, drag, land, jump, capture, bench, pressed marks |
| `troupe.ts` | Draws all pieces as copies, one call per kind and side |
| `shade.ts` | The one light and the clay material. Brass, wood, wire and felt are the same material with other numbers |
| `quads.ts` | Shade under things, and marks on the board |
| `mesh.ts`, `geometry.ts` | Mesh kit without Three.js (shared with `art/`), and the `.bin` loader |
| `kit.ts`, `emblems.ts` | Colours of a side, places of the emblems |
| `help.ts`, `picture.ts`, `workshop.ts`, `quality.ts` | Arrows and hand, menu pictures, title table, quality steps |
| `grounds/<game>/` | One ground per game |

## Units and directions

- One square is 1 unit. The board lies at y 0, centred, in the x-z plane. Seat 0 sits at positive z, near the camera.
- "Turn the board" turns the cells by half a turn. The scenery, the sun and the camera stay. A ground does nothing for it.

## A new ground

1. Make `grounds/<game>/index.ts` with two exports, `open` and `pieces`. The types are `OpenGround` and `Pieces` in `ground.ts`.
2. Add one line to `GROUNDS` in `ground.ts`. The import must stay dynamic, so that the ground loads only when it is picked.
3. Shared numbers, such as sun direction and floor height, go in `layout.ts`, so that the script in `art/` reads the same ones.

**`pieces: Pieces`** can be made and judged without the ground.

- `kinds`: the names the rules use in `Piece.kind`.
- `model(kind, seat, kit, fine)`: a closed model with its base at y 0, as `geometry(mesh, true)`. `fine` is 1, 0.8 or 0.6. Lower it in the number of sides, never in the outline. `kit` has the colours as linear light: `a`, `b`, `trim`, `mark` (readable on `a`), `band`, `sign`, `pattern`, `emblem`.
- `body(kind)`: radius and height for shade and touch.
- `careless`: small random turns in radians. 0 for figures.
- `facing: true`: pieces look toward the other side. Model them so that they look toward positive z.
- Emblem on a piece: `em` of a mesh point is `emblemAt(kit.emblem, u, v)`, and `[0, 0]` elsewhere. Keep the two in separate `part`s of a `skin`, with `seams: true`.

**`open(shared): Promise<Ground>`** loads and builds the place.

- `root`: everything that stands still. Merge it into as few meshes as possible: one with the `floor` material, one with `scenery`.
- `light`: see `Light` in `shade.ts`. `key` must be the same direction as in the bake.
- `baked`, `field`: the baked light of the floor (red: sun, green: sky, blue: 0.5 plain, above it paint, below it dirt) and the area it covers. Load it with `down: true`.
- `floors`: floor materials that get pressed marks.
- `cells`, `at(cell, out)`, `size` (half a cell). `frame`: what the camera has to show. `fill` is the part of the screen height.
- `rest(seat, n, out)`: place of the n-th captured clay ball. `full`: pieces per seat at the start.
- `show`: start position for the picture in the menu. `under(x, z)`: height of the floor.
- `dispose()`: frees all of it. `shared` belongs to the stage.

## Art scripts

`art/court.mjs` is the example: it builds meshes with `src/scene/mesh.ts` and `art/lib/things.mjs`, bakes sun and sky with `art/lib/bake.mjs`, and writes `public/models/<name>.bin` and `public/textures/<name>.webp`.

- `node art/<name>.mjs fast` for tries, without `fast` for files that are published.
- `art/lib/sculpt.mjs` melts round shapes into one smooth skin, for figures and animals.
- Scenery that throws shade goes into the bake. Pieces throw their own shade, as a soft round column of `body`. Tall figures throw a long one with a low sun, so keep the sun above 35 degrees or make the body radius smaller.

## Limits

- Low quality: 60 draw calls, 110,000 triangles with all pieces, two picture reads per material. The court has 47,000 triangles and 2 calls. All 24 discs together have about 44,000 on low.
- A material reads relief and emblems, or relief and baked light. Do not add a third picture.
- No lights, no shadow maps, no screen effects. Tone and grade are part of each material.
- A new `ShaderMaterial` must end with `develop(...)` from `shade.ts`, or its colours do not match.
