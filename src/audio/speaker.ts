/** Spoken lines. The voice belongs to the device and does not pass through the mixer, so `onTalk` tells the music to step back. */
import { chooseVoice } from './rules.ts'

export class Speaker {
  private readonly onTalk: (talking: boolean) => void
  private readonly synth: SpeechSynthesis | null
  /** Kept here, because some browsers forget a line that nobody holds, and never report its end. */
  private line: SpeechSynthesisUtterance | null = null
  private guard: ReturnType<typeof setTimeout> | undefined
  /** A line that came before the list of voices was loaded. */
  private waiting: { text: string; until: number } | null = null
  private ready = false

  constructor(onTalk: (talking: boolean) => void) {
    this.onTalk = onTalk
    this.synth = typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined' ? null : speechSynthesis
    this.synth?.addEventListener?.('voiceschanged', () => {
      const w = this.waiting
      this.waiting = null
      if (w && Date.now() < w.until) this.say(w.text)
    })
    this.synth?.getVoices() // starts loading the list
  }

  /** iPads speak only after a first line inside a tap. This one is silent. */
  unlock() {
    if (this.ready || !this.synth) return
    const voice = chooseVoice(this.synth.getVoices())
    if (!voice) return
    this.ready = true
    if (this.synth.speaking) return
    const empty = new SpeechSynthesisUtterance(' ')
    empty.voice = voice; empty.volume = 0
    this.synth.speak(empty)
  }

  say(text: string) {
    this.stop()
    if (!this.synth || !text.trim()) return
    const voices = this.synth.getVoices(), voice = chooseVoice(voices)
    if (!voice) { if (!voices.length) this.waiting = { text, until: Date.now() + 1500 }; return }
    const line = new SpeechSynthesisUtterance(text)
    line.voice = voice; line.lang = voice.lang; line.rate = 0.88; line.pitch = 1.05
    const over = () => { if (this.line === line) this.end() }
    line.onend = over; line.onerror = over
    this.line = line
    this.onTalk(true)
    this.guard = setTimeout(over, 2500 + text.length * 130) // in case the end is never reported
    this.synth.speak(line)
  }

  stop() {
    this.waiting = null
    if (this.line || this.synth?.speaking) this.synth?.cancel()
    this.end()
  }
  private end() {
    clearTimeout(this.guard)
    if (!this.line) return
    this.line = null
    this.onTalk(false)
  }
}
