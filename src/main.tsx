import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { askToKeepStorage, healOldPage } from './shell.js'
import { director } from './ui/director.ts'
import './styles.css'

askToKeepStorage()
healOldPage()
createRoot(document.getElementById('root')!).render(<App />)
// The scene is large, so the title comes first and the scene joins it. `?flat` draws a plain board, for work on the screens.
director.begin(document.getElementById('stage') as HTMLCanvasElement, async (canvas) =>
  (import.meta.env.DEV && new URLSearchParams(location.search).has('flat') ? await import('./ui/dev/stage.ts') : await import('./scene/index.ts')).createStage(canvas))
if (import.meta.env.DEV) Object.assign(window, { director })
