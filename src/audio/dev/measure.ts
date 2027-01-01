/** Loudness as an ear hears it (ITU-R BS.1770 weighting), for the dev page and the tests. Pure. */
function biquad(x: Float32Array, b: number[], a: number[]): Float32Array {
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v
  }
  return y
}
function weighted(x: Float32Array, rate: number): Float32Array {
  let k = Math.tan((Math.PI * 1681.97) / rate), q = 0.70717
  const vh = 10 ** (3.99984 / 20), vb = vh ** 0.49967, a0 = 1 + k / q + k * k
  const shelf = biquad(x, [(vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q + k * k) / a0], [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0])
  k = Math.tan((Math.PI * 38.1355) / rate); q = 0.50033
  const d = 1 + k / q + k * k
  return biquad(shelf, [1, -2, 1], [(2 * (k * k - 1)) / d, (1 - k / q + k * k) / d])
}
export const db = (v: number) => 20 * Math.log10(Math.max(1e-9, v))
export type Numbers = { peak: number; /** Loudest 0.4 s. */ loudest: number; /** Whole length, silence left out. */ whole: number; /** What a speaker without bass (under 350 Hz) loses. */ loss: number }

/** Mono or several channels. Short sounds count as if silence followed, so that all cues are compared over the same 0.4 s. */
export function measure(channels: Float32Array[], rate: number): Numbers {
  const window = Math.round(rate * 0.4), hop = Math.round(rate * 0.1), padded = Math.max(channels[0].length, window) + window
  const windows = (cut: boolean) => {
    const sums = new Float64Array(Math.ceil(padded / hop))
    for (const c of channels) {
      let w = new Float32Array(padded); w.set(c)
      if (cut) { const g = Math.tan((Math.PI * 350) / rate), n = 1 / (1 + Math.SQRT2 * g + g * g), b = [n, -2 * n, n], a = [2 * (g * g - 1) * n, (1 - Math.SQRT2 * g + g * g) * n]; w = biquad(biquad(w, b, a), b, a) as Float32Array<ArrayBuffer> }
      w = weighted(w, rate) as Float32Array<ArrayBuffer>
      for (let i = 0; i < w.length; i++) sums[Math.floor(i / hop)] += w[i] * w[i]
    }
    const out: number[] = []
    for (let i = 0; i + 4 <= sums.length; i++) out.push((sums[i] + sums[i + 1] + sums[i + 2] + sums[i + 3]) / window)
    return out
  }
  const loud = (p: number) => -0.691 + 10 * Math.log10(Math.max(1e-12, p)), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)
  const gated = (l: number[]) => { const over = l.filter((p) => loud(p) > -70), gate = loud(mean(over)) - 10; return loud(mean(over.filter((p) => loud(p) > gate))) }
  const all = windows(false), small = windows(true)
  let peak = 0
  for (const c of channels) for (const v of c) peak = Math.max(peak, Math.abs(v))
  return { peak: db(peak), loudest: loud(Math.max(...all)), whole: gated(all), loss: gated(all) - gated(small) }
}
