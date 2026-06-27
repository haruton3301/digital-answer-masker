export interface RgbColor {
  r: number
  g: number
  b: number
}

export function rgbToHsv(red: number, green: number, blue: number): [number, number, number] {
  const r = red / 255
  const g = green / 255
  const b = blue / 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min

  let hue = 0
  const saturation = max === 0 ? 0 : (delta / max) * 255
  const value = max * 255

  if (delta !== 0) {
    switch (max) {
      case r:
        hue = 60 * (((g - b) / delta) % 6)
        break
      case g:
        hue = 60 * ((b - r) / delta + 2)
        break
      case b:
        hue = 60 * ((r - g) / delta + 4)
        break
      default:
        break
    }
  }

  return [Math.round(hue), Math.round(saturation), Math.round(value)]
}
