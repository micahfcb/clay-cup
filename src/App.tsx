import { useEffect, useSyncExternalStore } from 'react'
import { director } from './ui/director.ts'
import { Cups, Lift, Way } from './ui/Cups.tsx'
import { Lessons, Settings, Setup, Shelf, Title } from './ui/Menus.tsx'
import { Art } from './ui/parts.tsx'
import { End, Pause, Play } from './ui/Play.tsx'

export function App() {
  const now = useSyncExternalStore(director.subscribe, director.get)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const on = document.activeElement
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) {
        // Otherwise the same key press closes the dialog that it has just opened.
        e.preventDefault()
        const { screen, loading, ended, view } = director.now
        if (screen === 'play' && view?.mode === 'help') director.match?.help(false)
        else if (screen === 'play' && !ended && loading === null) director.pause(true)
        else if (screen !== 'title') director.back()
      } else if (e.key === 'Enter' && on instanceof HTMLButtonElement) return
      else if (director.now.screen === 'play' && director.key(e.key)) e.preventDefault()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])
  return (
    <>
      {now.screen === 'title' && <Title now={now} />}
      {now.screen === 'shelf' && <Shelf now={now} />}
      {now.screen === 'setup' && <Setup now={now} />}
      {now.screen === 'cups' && <Cups now={now} />}
      {now.screen === 'way' && <Way now={now} />}
      {now.screen === 'lift' && <Lift now={now} />}
      {now.screen === 'lessons' && <Lessons now={now} />}
      {now.screen === 'play' && <Play now={now} />}
      {now.screen === 'play' && now.ended && now.view?.result && <End now={now} />}
      {now.screen === 'play' && now.paused && <Pause now={now} />}
      {now.settings && <Settings now={now} />}
      <div className="turn-device" role="img" aria-label="Turn your device sideways"><Art name="device" /></div>
    </>
  )
}
