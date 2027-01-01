# Clay Cup

Classic board games on small clay soccer grounds. Pick a club for each side, then play against the computer or take turns on one device. There are nine games: checkers, chess, four in a row, mancala, ludo, tic-tac-toe, dominoes, reversi and nine men’s morris. In the Clay Cup, one club plays three rounds in different games, and a win puts its cup on the shelf and opens a new ball or dance.

Live at https://micahfcb.github.io/clay-cup/. Hold the device sideways. On an iPhone or iPad, open it in Safari and tap **Share → Add to Home Screen** to play full screen.

It is a static site built with Vite, React and Three.js. There is no server and no account. Clubs appear with their names and kit colors, and with emblems that were drawn for this game.

## Files

| File | What it does |
| --- | --- |
| `DESIGN.md` | The design: play, look, speed, decisions. |
| `src/contract.ts` | The interface between rules, match, picture, screens and sound. |
| `src/clubs.ts`, `src/games.ts` | The clubs with their kits, and the finished games. |
| `src/sim/` | Rules, computer players and lessons. One folder per game, and `WORDS.md` lists its word keys. |
| `src/match/` | Turns, undo, hints, help, lessons, saving, and the rules of a cup run (`cup.ts`). |
| `src/scene/` | The 3D picture, light, motion and touch. |
| `src/audio/` | Effects, music and voice, all made in code. |
| `src/ui/` | The screens. `director.ts` runs the app, `Cups.tsx` has the screens of the cup, `words.ts` holds all shared text, `memory.ts` describes the saved data. |
| `src/styles.css` | Layout and materials of the screens. |
| `art/ui/` | Draws the pictures in `public/ui/` and the app icon. |
| `public/` | Pictures, font, icons and the manifest. They are copied as they are. |
| `docs/` | The built site that GitHub Pages serves. |
| `tests/` | Node tests for rules, match, sound and screens. |

## Run locally

Use the Node version in `.tool-versions`.

```sh
npm install
npm run dev      # development server
npm test         # unit tests
npm run build    # type check, then build into docs/
```

In development, `?flat` replaces the 3D scene with a plain board.

To redraw the pictures of the screens, install `cwebp` and run `node art/ui/bake.ts` (all) or `node art/ui/bake.ts key title` (some). The coach takes a few minutes. After a change in a `WORDS.md`, run `node art/ui/words.ts`, which writes `src/ui/lines.ts`. For the icon, run `node art/ui/icon.ts` and then `npm run icons`.

## Saved data

Everything lives in the browser under one `localStorage` key, `clay-cup:v1`: the sound switches, the last choices and the open match of each game, the finished lessons, and the cups with their looks and the open run. Nothing leaves the device. If storage is blocked, the game still works until it is closed. Safari can delete the data of a site that was not opened for 7 days, unless it is on the Home Screen.

## Credits

The font is [Andika](https://software.sil.org/andika/) by SIL, under the SIL Open Font License (`public/fonts/andika-LICENSE.txt`).
