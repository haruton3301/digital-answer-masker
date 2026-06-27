import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { createMask, dilateMask, findBoundingBoxesFromMask, DILATION_RADIUS } from '../lib/colorMask'
import { rgbToHsv } from '../lib/rgbToHsv'
import type { HsvColor, HsvTolerance, MaskTarget } from '../types'

interface UseCameraResult {
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  isStreaming: boolean
  error: string | null
  startCamera: () => Promise<void>
  stopCamera: () => void
  sampleColorAtPoint: (x: number, y: number) => HsvColor | null
}

interface ProcOptions {
  procWidth?: number
  minArea?: number
  dilation?: number
}

export function useCamera(
  maskTarget: MaskTarget | null,
  tolerance: HsvTolerance,
  isSelectingColor: boolean,
  cameraFacingMode: 'user' | 'environment',
  options: ProcOptions = {},
): UseCameraResult {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const processingCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const lastFrameImageDataRef = useRef<ImageData | null>(null)
  const maskTargetRef = useRef<MaskTarget | null>(maskTarget)
  const toleranceRef = useRef<HsvTolerance>(tolerance)
  const isSelectingColorRef = useRef(isSelectingColor)
  const cameraFacingModeRef = useRef(cameraFacingMode)
  const renderFrameRef = useRef<(() => void) | null>(null)
  const freezeFrameRef = useRef(false)
  const procConfigRef = useRef({ procWidth: options.procWidth ?? 480, procHeight: 270, minArea: options.minArea ?? 20, dilation: options.dilation ?? DILATION_RADIUS })
  const trackedBoxesRef = useRef<Array<{ x: number; y: number; width: number; height: number; age: number }>>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    maskTargetRef.current = maskTarget
  }, [maskTarget])

  useEffect(() => {
    // update processing options if parent changes
    procConfigRef.current.procWidth = options.procWidth ?? procConfigRef.current.procWidth
    procConfigRef.current.minArea = options.minArea ?? procConfigRef.current.minArea
    procConfigRef.current.dilation = options.dilation ?? procConfigRef.current.dilation
  }, [options.procWidth, options.minArea, options.dilation])

  useEffect(() => {
    toleranceRef.current = tolerance
  }, [tolerance])

  useEffect(() => {
    cameraFacingModeRef.current = cameraFacingMode
  }, [cameraFacingMode])

  useEffect(() => {
    isSelectingColorRef.current = isSelectingColor
    freezeFrameRef.current = false

    if (!isSelectingColor && isStreaming && streamRef.current && renderFrameRef.current) {
      animationFrameRef.current = window.requestAnimationFrame(renderFrameRef.current)
    }
  }, [isSelectingColor, isStreaming])

  useEffect(() => {
    if (!isStreaming) {
      return
    }

    stopCamera()
    void startCamera()
  }, [cameraFacingMode])

  const stopCamera = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    freezeFrameRef.current = false
    renderFrameRef.current = null
    setIsStreaming(false)
  }, [])

  const startCamera = useCallback(async () => {
    if (streamRef.current) {
      return
    }

    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('このブラウザではカメラAPIに対応していません。HTTPSまたはlocalhostでお試しください。')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: cameraFacingModeRef.current,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })

      streamRef.current = stream

      const video = videoRef.current
      const canvas = canvasRef.current

      // create processing canvas if not exists
      if (!processingCanvasRef.current) {
        const pc = document.createElement('canvas')
        processingCanvasRef.current = pc
      }

      const pcanvas = processingCanvasRef.current

      if (!video || !canvas) {
        throw new Error('ビデオ要素またはキャンバス要素が見つかりません。')
      }

      video.srcObject = stream
      await video.play()

      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480

      // setup processing canvas size based on desired procWidth and video aspect
      const desiredProcW = procConfigRef.current.procWidth
      const aspect = (video.videoWidth || canvas.width) / (video.videoHeight || canvas.height)
      const procW = desiredProcW
      const procH = Math.max(1, Math.round(procW / aspect))
      pcanvas.width = procW
      pcanvas.height = procH

      const renderFrame = () => {
        renderFrameRef.current = renderFrame

        if (!video.videoWidth || !video.videoHeight) {
          animationFrameRef.current = window.requestAnimationFrame(renderFrame)
          return
        }

        const context = canvas.getContext('2d')
        if (!context) {
          return
        }

        if (isSelectingColorRef.current) {
          if (!freezeFrameRef.current) {
            context.drawImage(video, 0, 0, canvas.width, canvas.height)
            lastFrameImageDataRef.current = context.getImageData(0, 0, canvas.width, canvas.height)
            freezeFrameRef.current = true
          }
          return
        }

        freezeFrameRef.current = false

        // draw full-res frame to display canvas
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        const sourceImageData = context.getImageData(0, 0, canvas.width, canvas.height)
        lastFrameImageDataRef.current = sourceImageData

        // draw downscaled frame to processing canvas
        const pctx = pcanvas.getContext('2d')
        if (!pctx) return
        pctx.drawImage(video, 0, 0, pcanvas.width, pcanvas.height)
        const procImage = pctx.getImageData(0, 0, pcanvas.width, pcanvas.height)

        // create mask at low resolution
        const targetColor = maskTargetRef.current?.color ?? null
        let mask: boolean[][] = []
        if (targetColor) {
          mask = createMask(procImage, targetColor, toleranceRef.current)
          // dilate to expand characters
          mask = dilateMask(mask, procConfigRef.current.dilation)
        }

        // find bounding boxes from mask (low-res)
        const boxes = targetColor ? findBoundingBoxesFromMask(mask, procConfigRef.current.minArea) : []

        // simple temporal smoothing / tracking across frames
        const maxAge = 6
        const iouThreshold = 0.15

        const tracked = trackedBoxesRef.current

        function iou(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
          const ax1 = a.x
          const ay1 = a.y
          const ax2 = a.x + a.width
          const ay2 = a.y + a.height
          const bx1 = b.x
          const by1 = b.y
          const bx2 = b.x + b.width
          const by2 = b.y + b.height
          const ix1 = Math.max(ax1, bx1)
          const iy1 = Math.max(ay1, by1)
          const ix2 = Math.min(ax2, bx2)
          const iy2 = Math.min(ay2, by2)
          const iw = Math.max(0, ix2 - ix1)
          const ih = Math.max(0, iy2 - iy1)
          const inter = iw * ih
          const union = a.width * a.height + b.width * b.height - inter
          return union <= 0 ? 0 : inter / union
        }

        const newTracked: typeof tracked = tracked.map((t) => ({ ...t, age: t.age - 1 }))

        for (const nb of boxes) {
          // try to match existing tracked box
          let bestIdx = -1
          let bestIou = 0
          for (let i = 0; i < newTracked.length; i++) {
            const t = newTracked[i]
            const val = iou(t, nb)
            if (val > bestIou) {
              bestIou = val
              bestIdx = i
            }
          }

          if (bestIdx >= 0 && bestIou >= iouThreshold) {
            // merge by averaging
            const t = newTracked[bestIdx]
            t.x = Math.round((t.x + nb.x) / 2)
            t.y = Math.round((t.y + nb.y) / 2)
            t.width = Math.round((t.width + nb.width) / 2)
            t.height = Math.round((t.height + nb.height) / 2)
            t.age = maxAge
          } else {
            newTracked.push({ x: nb.x, y: nb.y, width: nb.width, height: nb.height, age: maxAge })
          }
        }

        // remove expired tracked boxes
        trackedBoxesRef.current = newTracked.filter((t) => t.age > 0)

        // draw tracked boxes mapped to full resolution
        const scaleX = canvas.width / pcanvas.width
        const scaleY = canvas.height / pcanvas.height
        context.save()
        context.fillStyle = 'rgba(0,0,0,1)'
        for (const t of trackedBoxesRef.current) {
          const rx = Math.round(t.x * scaleX)
          const ry = Math.round(t.y * scaleY)
          const rw = Math.round(t.width * scaleX)
          const rh = Math.round(t.height * scaleY)
          context.fillRect(rx, ry, rw, rh)
        }
        context.restore()

        animationFrameRef.current = window.requestAnimationFrame(renderFrame)
      }

      setIsStreaming(true)
      setError(null)
      animationFrameRef.current = window.requestAnimationFrame(renderFrame)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'カメラを開始できませんでした。'
      setError(message)
      stopCamera()
    }
  }, [stopCamera])

  const sampleColorAtPoint = useCallback((x: number, y: number): HsvColor | null => {
    const frame = lastFrameImageDataRef.current
    if (!frame) {
      return null
    }

    const width = frame.width
    const height = frame.height

    if (x < 0 || y < 0 || x >= width || y >= height) {
      return null
    }

    const index = (y * width + x) * 4
    const red = frame.data[index]
    const green = frame.data[index + 1]
    const blue = frame.data[index + 2]

    const [hue, saturation, value] = rgbToHsv(red, green, blue)
    return {
      h: hue,
      s: saturation,
      v: value,
    }
  }, [])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  return {
    videoRef,
    canvasRef,
    isStreaming,
    error,
    startCamera,
    stopCamera,
    sampleColorAtPoint,
  }
}
