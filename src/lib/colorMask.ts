import type { HsvColor, HsvTolerance } from '../types'
import { rgbToHsv } from './rgbToHsv'

export function sensitivityToTolerance(sensitivity: number): HsvTolerance {
  return {
    h: Math.max(5, sensitivity * 0.3),
    s: Math.max(20, sensitivity * 1.5),
    v: Math.max(20, sensitivity * 1.5),
  }
}

export const DEFAULT_SENSITIVITY = 35
export const DILATION_RADIUS = 3

function getHueDifference(hue: number, targetHue: number): number {
  const delta = Math.abs(hue - targetHue)
  return delta > 180 ? 360 - delta : delta
}

function isPixelMatchingColor(
  hue: number,
  saturation: number,
  value: number,
  targetColor: HsvColor,
  tolerance: HsvTolerance,
): boolean {
  const inHue = getHueDifference(hue, targetColor.h) <= tolerance.h
  const inSaturation = Math.abs(saturation - targetColor.s) <= tolerance.s
  const inValue = Math.abs(value - targetColor.v) <= tolerance.v

  return inHue && inSaturation && inValue
}

export function createMask(
  imageData: ImageData,
  targetColor: HsvColor,
  tolerance: HsvTolerance,
): boolean[][] {
  const { data, width, height } = imageData
  const mask: boolean[][] = Array.from({ length: height }, () => Array(width).fill(false))

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      const red = data[index]
      const green = data[index + 1]
      const blue = data[index + 2]
      const [hue, saturation, value] = rgbToHsv(red, green, blue)

      if (isPixelMatchingColor(hue, saturation, value, targetColor, tolerance)) {
        mask[y][x] = true
      }
    }
  }

  return mask
}

export function dilateMask(mask: boolean[][], radius: number): boolean[][] {
  const height = mask.length
  const width = mask[0]?.length ?? 0
  const dilated: boolean[][] = mask.map((row) => [...row])

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y][x]) {
        continue
      }

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const ny = y + dy
          const nx = x + dx

          if (ny >= 0 && ny < height && nx >= 0 && nx < width && mask[ny][nx]) {
            dilated[y][x] = true
            break
          }
        }
        if (dilated[y][x]) break
      }
    }
  }

  return dilated
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
  area: number
}

export function findBoundingBoxesFromMask(mask: boolean[][], minArea = 20): Box[] {
  const h = mask.length
  const w = mask[0]?.length ?? 0
  const visited: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false))
  const boxes: Box[] = []

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y][x] || visited[y][x]) continue

      const queue: [number, number][] = [[x, y]]
      visited[y][x] = true
      let minX = x
      let maxX = x
      let minY = y
      let maxY = y
      let area = 0

      while (queue.length) {
        const [cx, cy] = queue.shift() as [number, number]
        area++
        if (cx < minX) minX = cx
        if (cx > maxX) maxX = cx
        if (cy < minY) minY = cy
        if (cy > maxY) maxY = cy

        const neigh: [number, number][] = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ]

        for (const [nx, ny] of neigh) {
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && !visited[ny][nx] && mask[ny][nx]) {
            visited[ny][nx] = true
            queue.push([nx, ny])
          }
        }
      }

      if (area >= minArea) {
        boxes.push({ x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, area })
      }
    }
  }

  return boxes
}

interface RGBColor {
  r: number
  g: number
  b: number
}

export function getSurroundingAverageColor(
  x: number,
  y: number,
  imageData: ImageData,
  mask: boolean[][],
  searchRadius: number = 15,
): RGBColor {
  const { data, width, height } = imageData
  let r = 0
  let g = 0
  let b = 0
  let count = 0

  for (let dy = -searchRadius; dy <= searchRadius; dy++) {
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      const ny = y + dy
      const nx = x + dx

      if (ny < 0 || ny >= height || nx < 0 || nx >= width) {
        continue
      }

      if (!mask[ny][nx]) {
        const index = (ny * width + nx) * 4
        r += data[index]
        g += data[index + 1]
        b += data[index + 2]
        count += 1
      }
    }
  }

  return {
    r: count > 0 ? Math.round(r / count) : 255,
    g: count > 0 ? Math.round(g / count) : 255,
    b: count > 0 ? Math.round(b / count) : 255,
  }
}

export function applyColorMaskWithSurrounding(
  sourceImageData: ImageData,
  targetColor: HsvColor | null,
  tolerance: HsvTolerance,
  dilationRadius: number = DILATION_RADIUS,
): ImageData {
  if (!targetColor) {
    return sourceImageData
  }

  const { width, height } = sourceImageData
  const imageCopy = new ImageData(new Uint8ClampedArray(sourceImageData.data), width, height)
  const { data } = imageCopy

  const mask = createMask(imageCopy, targetColor, tolerance)
  const dilatedMask = dilateMask(mask, dilationRadius)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (dilatedMask[y][x]) {
        const avgColor = getSurroundingAverageColor(x, y, sourceImageData, dilatedMask)
        const index = (y * width + x) * 4

        data[index] = avgColor.r
        data[index + 1] = avgColor.g
        data[index + 2] = avgColor.b
      }
    }
  }

  return imageCopy
}
