export interface HsvColor {
  h: number
  s: number
  v: number
}

export interface HsvTolerance {
  h: number
  s: number
  v: number
}

export interface MaskTarget {
  id: string
  label: string
  color: HsvColor
  sensitivity: number
}
