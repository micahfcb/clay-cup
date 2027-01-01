/** Copies the lines of every src/sim/<game>/WORDS.md into src/ui/lines.ts: `node art/ui/words.ts`. */
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../src/', import.meta.url)
const out: string[] = []
for (const game of readdirSync(new URL('sim/', root)).sort()) {
  const file = new URL(`sim/${game}/WORDS.md`, root)
  if (!existsSync(file)) continue
  const rows = [...readFileSync(file, 'utf8').matchAll(/^\| *`?(\w+)`?(?: \([^|]*\))? *\| *([^|]+?) *\| *([^|]+?) *\|$/gm)].filter((r) => r[1] !== 'Key')
  out.push(`  ${game}: {\n${rows.map(([, key, line, said]) => `    ${key}: [${JSON.stringify(line)}, ${JSON.stringify(said)}],`).join('\n')}\n  },`)
}
writeFileSync(new URL('ui/lines.ts', root), `/** Made by art/ui/words.ts from src/sim/<game>/WORDS.md. Change the words there. */\nimport type { GameId } from '../contract.ts'\n\nexport const LINES: Partial<Record<GameId, Record<string, [line: string, said: string]>>> = {\n${out.join('\n')}\n}\n`)
