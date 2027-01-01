# Clay Cup: design

Classic board games on small clay soccer grounds. Each side picks a club, and the pieces wear its kit. One person against the computer, or people who take turns on one device. Landscape 3D for a beginner who hardly reads, on a low-cost 8 inch tablet, phones, larger tablets and computers.

**Must be excellent:** picking up a clay piece and setting it down.
**Signature:** every landing presses a mark into the board, which fades over about three turns.

Order: checkers, chess, then mancala and four in a row, then tic-tac-toe, dominoes, ludo, reversi, nine men's morris, then the cup run. `src/games.ts` lists the finished games. Others cannot be reached.

## Structure

`src/contract.ts` is the interface. `src/clubs.ts` holds clubs and kits. Nobody edits these two except the lead.

| Folder | Holds |
| --- | --- |
| `src/sim/<game>/` | Rules, value, explanations, lessons. Pure. `src/sim/search.ts`: shared computer player |
| `src/match/` | Turns, undo, hint, help, lessons, saving, the worker for the computer |
| `src/scene/` | Renderer, clay material, light, input, one file or folder per ground in `grounds/` |
| `src/ui/` | React screens, word list in `words.ts` |
| `src/audio/` | Effects, music, voice, all made in code |
| `art/` | Scripts that make models and pictures |

Relative imports carry their extension (`.ts`, `.tsx`), because the tests run in Node directly.

## Play

- Tap a piece: it lifts within 100 ms, and its targets light up. Tap a target, or drag and let go. A wrong tap makes the piece shake its head. Snap to the nearest legal target within 1.5 squares.
- A chain of jumps: each stop can be tapped. When only one way is left, it finishes by itself.
- The computer waits 0.6 to 1.5 s, never over 2.5 s on the weakest device.
- Levels are one to four whistles. 1: looks at its own move only, makes believable mistakes, and the game warns before a piece is left open. 2: sees one-move captures and wins, and misses some. 3: about three plies. 4: the strongest search inside the time.
- Strength inside a level never changes. Three wins in a row offer the next level, three losses the one below. The player decides.
- Question mark: pauses the match and never changes it. Tap a piece: it acts out its moves with clay arrows, and its name and rule are shown and spoken. Tap the board: the goal of the game and the rules that matter now.
- Hint: one good move with a hand, and the reason as a picture.
- Undo is free against the computer. Two people both agree.
- Learn mode: three to six lessons under 60 seconds, one rule each. They cannot be lost. They can be skipped and repeated. The last is a short guided match.
- Captures last at most 1.2 s, a tap skips them, and after the fifth they take 0.5 s. A captured piece squashes into a clay ball and rolls to the bench.
- The end shows the reason for 2 s, then one large button starts again.
- The match is saved after each move and continues after closing.
- The camera never turns between turns. "Turn the board" is a switch in pause.

## Look

Stop-motion miniature, seen like macro photography of a handmade set.

- **Readable first.** The state of the game is clear at a glance: whose pieces, where, whose turn, what can move, what changed last. This ranks above decoration, and the clay serves it.
  - One side is light and one is dark, for every pair of clubs (`src/ui/kits.ts`). At least 75% of what is seen of a piece is the main colour `a` of its side, also hair, hats and bases. `b`, trim and emblem are accents.
  - The board is one quiet middle tone, far from both sides: low colour, low pattern, no long shadows across it. Empty places look empty.
  - Scenery is calmer, darker or paler than the board and the pieces. Full colour belongs to the pieces and to the glow.
  - Glow only on what can be touched now. A quiet mark shows the last move.
- **Camera:** fixed per board, pitch 50 to 60 degrees, whole board visible, board 88 to 94% of the screen height, long lens. At most 6% push-in for a capture.
- **Units:** one board square is 1 unit. The board lies in the x-z plane, centred at the origin. Seat 0 sits at positive z, near the camera.
- **Clay:** fingerprints and tool marks in the relief, uneven edges, seams where two colours meet, a soft wide highlight. Eyes are glazed beads with one sharp highlight.
- **Beside the clay:** brushed brass, turned wood, net string, felt. At least three materials in each frame.
- **Motion:** pieces pose at 12 steps per second. Camera, drag and travel run at full rate.
- **Sides:** kit, pressed emblem, and an outline for each seat: 0 round, 1 eight-sided, 2 square, 3 three-sided. Colour alone never decides. If kits are close, the second seat wears the away kit.
- **Emblems are our own.** No real crest, sponsor, maker's logo, trophy or competition sign. No real player.
- **Interface:** clay slabs, brass plates, a wooden tool, lit from the same side as the scene. Pictures of pieces are renders of the models. One warm accent for the main action on a screen. Four words or fewer per line.
- **Never:** smooth plastic, thick outlines, sticker or candy buttons, emoji, flat "?" badges, a page of tiles.

| Game | Ground | Light | Pieces |
| --- | --- | --- | --- |
| Checkers | Street court: worn clay asphalt, painted lines, low wall, wire fence | Late sun from the left, long blue shade of the fence | Thick discs, kit stripes around the rim, emblem on top. A king wears a crown and an armband |
| Chess | Stadium with a mowed pitch and stands | Low gold sun from the back left, blue shade | Captain, number 10, goalkeeper in a tower, winger with a pointed hood, rider, academy child |
| Mancala | Beach | High sun, turquoise bounce | Clay balls, two goals |
| Four in a row | Goal mouth | Floodlight at dusk | Balls that drop into a goal frame |
| Dominoes | Table in the team bus | Window light that passes by | Tiles with balls as dots |
| Ludo | Training ground | Fresh morning | Runners |
| Reversi | Snow pitch | Cool overcast, warm windows | Two-sided shirts |
| Tic-tac-toe | Schoolyard wall and chalk court | Bright late morning | Kit balls and crossed boots, large and few |
| Nine men's morris | Rooftop court | Evening over the city | Players on the lines |

## Speed

8 inch tablet, 2 GB. Goal 60 frames per second, never under 30. Low quality: 60 draw calls, 110,000 triangles, two texture reads per material. First download at most 6 MB, each further ground 2 MB. Draw only when something moves. Instanced pieces. The lowest quality keeps fingerprints, contact shade and outlines.

## Decisions
- Board games leave the two-thumb rule: nothing is timed, and the tablet can lie on a table. Buttons sit in the lower corners, at least 15 mm wide.
- All games are open from the start, without locks.
- Checkers is the first finished game.
