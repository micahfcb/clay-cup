/** Small made things that every screen uses: slabs, keys, signs, pictures of pieces. */
import { file } from '../files.ts'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { club } from '../clubs.ts'
import type { Cue, Level, Subject } from '../contract.ts'
import { director } from './director.ts'
import { LEVEL_NAMES } from './words.ts'
import { SIGN_COLS, SIGN_ORDER, type SignName } from './signs.ts'

const ROWS = Math.ceil(SIGN_ORDER.length / SIGN_COLS)
export function Sign({ name }: { name: SignName }) {
  const i = SIGN_ORDER.indexOf(name)
  return <span className="sign" aria-hidden="true" style={{ backgroundPosition: `${((i % SIGN_COLS) / (SIGN_COLS - 1)) * 100}% ${(Math.floor(i / SIGN_COLS) / (ROWS - 1)) * 100}%` }} />
}
/** A button that has just appeared, or has just changed its meaning, ignores the rest of a double tap. */
function useCalm(label: string) {
  const since = useRef({ label: '', at: 0 })
  useEffect(() => { since.current = { label, at: performance.now() } }, [label])
  return () => performance.now() - since.current.at > 220
}
type Press = { onPress: () => void; label: string; cue?: Cue['cue']; disabled?: boolean; className?: string; autoFocus?: boolean }
/** A square key of clay with a brass sign. */
export function Key({ sign, label, onPress, cue = 'press', disabled, on, off, main, className = '', autoFocus }: Press & { sign: SignName; on?: boolean; off?: boolean; main?: boolean }) {
  const calm = useCalm(label)
  return (
    <button type="button" className={`key ${on ? 'is-on' : ''} ${off ? 'is-off' : ''} ${main ? 'is-main' : ''} ${className}`} aria-label={label} title={label} aria-pressed={on === undefined ? undefined : on}
      disabled={disabled} autoFocus={autoFocus} onClick={() => { if (!calm()) return; director.cue(cue); onPress() }}>
      <Sign name={sign} />{off && <Sign name="slash" />}
    </button>
  )
}
/** A wide slab with a word. `main` is the one warm button of a screen. */
export function Bar({ sign, children, label, onPress, cue = 'press', disabled, main, className = '', autoFocus }: Press & { sign?: SignName; children?: ReactNode; main?: boolean }) {
  const calm = useCalm(label)
  return (
    <button type="button" className={`bar ${main ? 'is-main' : ''} ${className}`} aria-label={label} disabled={disabled} autoFocus={autoFocus} onClick={() => { if (!calm()) return; director.cue(cue); onPress() }}>
      {sign && <Sign name={sign} />}{children ?? <span className="word">{label}</span>}
    </button>
  )
}
const art = (name: string) => file(`ui/${name}.webp`)
export const Art = ({ name, className = '' }: { name: string; className?: string }) => <img className={`art ${className}`} src={art(name)} alt="" draggable={false} />

/** Opens a dialog, and puts the keyboard on what is chosen there. */
export const open = (d: HTMLDialogElement | null) => { if (d && !d.open) { d.showModal(); (d.querySelector<HTMLElement>('[aria-checked=true]') ?? d.querySelector<HTMLElement>('.is-main'))?.focus() } }
const made = new Map<string, Promise<string>>()
/** A render of the real model. Until it is there, a plain lump keeps the place. */
export function Picture({ of, size, className = '', style, or }: { of: Subject; size: number; className?: string; style?: CSSProperties; /** A picture from public/ui while the stage has none. */ or?: string }) {
  const key = JSON.stringify([of, size, director.now.memory.settings.classic]), [src, setSrc] = useState<{ key: string; url: string } | null>(null), ready = director.now.stageReady
  useEffect(() => {
    let here = true
    const stage = director.stage
    if (!stage) return
    let p = made.get(key)
    if (!p) { p = stage.picture(of, size); made.set(key, p); p.catch(() => made.delete(key)) }
    p.then((url) => { if (here) setSrc({ key, url }) }, (e) => { if (!or) console.warn('No picture', e); else if (here) setSrc({ key, url: art(or) }) })
    return () => { here = false }
  }, [key, ready])
  return <span className={`picture ${className}`} style={style}>{src && <img key={src.url.length + key} src={src.url} alt="" draggable={false} />}</span>
}
const LEVELS: Level[] = [1, 2, 3, 4]
/** The four whistles that choose how strong the computer plays. Without `pick` they only show it. */
export const Levels = ({ level, pick, away }: { level: Level; pick?: (l: Level) => void; away?: boolean }) => (
  <div className={`levels ${away ? 'is-away' : ''}`} role="radiogroup" aria-label="How strong" inert={away || !pick}>
    {LEVELS.map((l) => <button key={l} type="button" role="radio" aria-checked={level === l} aria-label={LEVEL_NAMES[l]} className="level" onClick={() => pick?.(l)}><Art name={l <= level ? 'whistle-on' : 'whistle'} /></button>)}
    <span className="level-name">{LEVEL_NAMES[level]}</span>
  </div>
)
export const Whistles = ({ level }: { level: Level }) => <span className="whistles" aria-hidden="true">{[1, 2, 3, 4].map((i) => <Art key={i} name={i <= level ? 'whistle-on' : 'whistle'} />)}</span>
export type Mood = 'talk' | 'point' | 'cheer' | 'think'
export const Coach = ({ mood }: { mood: Mood }) => <Art key={mood} name={`coach-${mood}`} className="coach" />
export const clubName = (id: string) => club(id).name
