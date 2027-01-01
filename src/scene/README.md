# The picture

`createStage(canvas)` in `index.ts` gives the `Stage` of `src/contract.ts`. It follows a match and never changes it, apart from handing it taps and drags. It draws only while something moves.

| File | Holds |
| --- | --- |
| `index.ts` | Camera, marks, loop, opening and closing |
| `touch.ts`, `input.ts` | From a finger to a cell, and what is a tap and what is a drag. A tap means what lay under the finger when it came down. Tested in `tests/touch.test.ts` |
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
2. A game with a second set of pieces also exports `classic(): Promise<Pieces>`. `stage.settings.classic` picks it for the next `open` and the next pictures.
3. Add one line to `GROUNDS` in `ground.ts`. The import must stay dynamic, so that the ground loads only when it is picked.
4. Shared numbers, such as sun direction and floor height, go in `layout.ts`, so that the script in `art/` reads the same ones.

**`pieces: Pieces`** can be made and judged without the ground.

- `kinds`: the names the rules use in `Piece.kind`.
- `model(kind, seat, kit, fine, kits)`: `kits` has the colours of all seats, for pieces that wear both.
  It gives a closed model with its base at y 0, as `geometry(mesh, true)`. `fine` is 1, 0.8 or 0.6. Lower it in the number of sides, never in the outline. `kit` has the colours as linear light: `a`, `b`, `trim`, `mark` (readable on `a`), `band`, `sign`, `pattern`, `emblem`.
- `body(kind)`: radius and height for shade and touch. `shade` is a smaller radius for the shade of a ball, `box` gives a long tile a shade with corners. `weight` makes a light piece land softly (a ball: 0.3). Figures taller than 0.6 are also found by a tap on their head.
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

## Only for games that need it

All of these are optional members of `Ground`. A plain board of squares leaves them out.

| Member | Use |
| --- | --- |
| `pose(piece, all, out)` | Stands a piece itself: heaps, hands, chains, two runners on one cell. Replaces `at` + `stack`, the yaw and the size. It is asked for every piece after each beat, and pieces whose pose changed move over quietly. `stack` is the number of pieces in the cell before this one arrived. Set `out.still` for things that stay near the viewer on a turned board |
| `dress(kits, flip)` | Towels, flags and lanes wear the colours. Called after opening, for new sides, for a turned board and for the menu picture |
| `touch(p, cells)` | Finds the cell for a touch, for lanes and wide pits. `p` is on the board before turning. `cells` are the legal ones, or all in help |
| `pace` | `{ jump: { long, next, high } }`: seconds in the air, seconds until the next beat, height. Beats may overlap |
| `tally(counts)` | Pieces that rest on each cell, after every start and landing |
| `owner(piece)` | Seat whose colours a piece without a seat wears |
| `spot(cell)` | Half size of the mark of this cell |
| `lift` | How high a lifted piece goes, when the usual 0.62 hides what stands behind it |
| `glow` | Strength of the glow around what can be touched, 1 without it. A number, or a function of the cell. Above 1 the piece also rises and shines |
| `shines(cell)` | True where a piece covers the ring around its cell. The piece rises and glows in its place |
| `sows` | Help shows one piece for each stop, and not one piece along the way |
| `standing: { z, up }` | An upright board. Marks, touch, hand and arrows work on its front. It is never turned |
| `outline` | Corners for the menu picture. With it the picture uses the camera of `frame` |
| `focus` | Where the lens is sharp: x, z, near, far |
| `step(time, calm)` | Life in the scenery. Returns how often to draw: `'fast'`, `'slow'` or `null` |

`look.uPass` in `shade.ts` is a light that passes over everything: place, 1 / distance along x and z, strength. `setLight` turns it off, so set it in `step`.

## The end of a match

When a person wins, the winner's pieces dance and crumbs fly for about 1.6 seconds (`Cast.cheer`). `settings.dance` picks `hop`, `wave`, `spin` or `tower`. Upright boards show `wave` in place of `tower`. Every piece ends where it stood. A loss stays calm, and less motion shows nothing.

## The cup

`looks.ts` loads `pieces/cup.ts`, `pieces/balls.ts` and `party.ts` on demand and holds their types. `celebrate(club, level)` puts the party on the workshop table until the next `look`. `settings.ball` reaches the models as the last argument of `Pieces.model`.

## What the steps look like

- `add`, then `move` of the same piece: it grows where it was added. `add` alone falls from above.
- `move` with `drop`: falls when the start is higher, and flies in an arc when it is not. On an upright board it bounces once.
- `capture` with `by`: squashed to a ball that rolls to `rest`. Followed by `add` of the same id, the ball rolls there and the piece grows out of it. Without `by`: cleared away after a round, without a squash.
- `become` with another `seat`, or from or to the kind `back`: turned over around z of the model, with the cue `flip`. With a `move` in the same beat: the kind changes as it leaves. Everything else is a crowning.
- `dice`: throws the piece whose kind starts with `dice`. It lands as `dice<value>`.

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
