/** Small made things that every screen uses: slabs, keys, signs, pictures of pieces. */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { club } from '../clubs.ts'
import type { Cue, Level, Subject } from '../contract.ts'
import { director } from './director.ts'
import { SIGN_COLS, SIGN_ORDER, type SignName } from './signs.ts'

const ROWS = Math.ceil(SIGN_ORDER.length / SIGN_COLS)
export function Sign({ name }: { name: SignName }) {
  const i = SIGN_ORDER.indexOf(name)
  return <span className="sign" aria-hidden="true" style={{ backgroundPosition: `${((i % SIGN_COLS) / (SIGN_COLS - 1)) * 100}% ${(Math.floor(i / SIGN_COLS) / (ROWS - 1)) * 100}%` }} />
}
type Press = { onPress: () => void; label: string; cue?: Cue['cue']; disabled?: boolean; className?: string; autoFocus?: boolean }
/** A square key of clay with a brass sign. */
export function Key({ sign, label, onPress, cue = 'press', disabled, on, off, main, className = '', autoFocus }: Press & { sign: SignName; on?: boolean; off?: boolean; main?: boolean }) {
  return (
    <button type="button" className={`key ${on ? 'is-on' : ''} ${off ? 'is-off' : ''} ${main ? 'is-main' : ''} ${className}`} aria-label={label} title={label} aria-pressed={on === undefined ? undefined : on}
      disabled={disabled} autoFocus={autoFocus} onClick={() => { director.cue(cue); onPress() }}>
      <Sign name={sign} />{off && <Sign name="slash" />}
    </button>
  )
}
/** A wide slab with a word. `main` is the one warm button of a screen. */
export function Bar({ sign, children, label, onPress, cue = 'press', disabled, main, className = '', autoFocus }: Press & { sign?: SignName; children?: ReactNode; main?: boolean }) {
  return (
    <button type="button" className={`bar ${main ? 'is-main' : ''} ${className}`} aria-label={label} disabled={disabled} autoFocus={autoFocus} onClick={() => { director.cue(cue); onPress() }}>
      {sign && <Sign name={sign} />}{children ?? <span className="word">{label}</span>}
    </button>
  )
}
const art = (name: string) => `./ui/${name}.webp`
export const Art = ({ name, className = '' }: { name: string; className?: string }) => <img className={`art ${className}`} src={art(name)} alt="" draggable={false} />

const made = new Map<string, Promise<string>>()
/** A render of the real model. Until it is there, a plain lump keeps the place. */
export function Picture({ of, size, className = '', style }: { of: Subject; size: number; className?: string; style?: CSSProperties }) {
  const key = JSON.stringify([of, size]), [src, setSrc] = useState<{ key: string; url: string } | null>(null), ready = director.now.stageReady
  useEffect(() => {
    let here = true
    const stage = director.stage
    if (!stage) return
    let p = made.get(key)
    if (!p) { p = stage.picture(of, size); made.set(key, p); p.catch(() => made.delete(key)) }
    p.then((url) => { if (here) setSrc({ key, url }) }, (e) => console.warn('No picture', e))
    return () => { here = false }
  }, [key, ready])
  return <span className={`picture ${className}`} style={style}>{src && <img key={src.url.length + key} src={src.url} alt="" draggable={false} />}</span>
}
export const Whistles = ({ level }: { level: Level }) => <span className="whistles" aria-hidden="true">{[1, 2, 3, 4].map((i) => <Art key={i} name={i <= level ? 'whistle-on' : 'whistle'} />)}</span>
export type Mood = 'talk' | 'point' | 'cheer' | 'think'
export const Coach = ({ mood }: { mood: Mood }) => <Art key={mood} name={`coach-${mood}`} className="coach" />
export const clubName = (id: string) => club(id).name
