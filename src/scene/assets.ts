/** Files of the picture, loaded once per stage. Paths follow the page, so the game also runs in a subfolder. */
import { ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, Texture } from 'three'

export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`
export function loadTexture(path: string, o: { repeat?: boolean; sharp?: number; /** The first row of the picture is v 0. */ down?: boolean } = {}): Promise<Texture> {
  const loader = new ImageBitmapLoader(); loader.setOptions({ imageOrientation: o.down ? 'none' : 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  return loader.loadAsync(asset(path)).then((image) => {
    const t = new Texture(image); t.flipY = false; t.colorSpace = NoColorSpace; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = o.sharp ?? 2
    if (o.repeat) t.wrapS = t.wrapT = RepeatWrapping
    t.needsUpdate = true; return t
  })
}
