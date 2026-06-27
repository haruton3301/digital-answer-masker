import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

interface ProcessedViewProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
  isStreaming: boolean
  isSelectingColor: boolean
  onCanvasTap: (event: ReactPointerEvent<HTMLCanvasElement>) => void
}

export function ProcessedView({ canvasRef, isStreaming, isSelectingColor, onCanvasTap }: ProcessedViewProps) {
  return (
    <section className="processed-stage">
      <canvas ref={canvasRef} className="processed-canvas" onPointerDown={onCanvasTap} />
      {!isStreaming ? (
        <div className="overlay-hint">
          <p>カメラを開始してください。</p>
        </div>
      ) : null}
      {isSelectingColor ? (
        <div className="overlay-hint overlay-top">
          <p>画面をタップして、マスクしたい色を選択してください。</p>
        </div>
      ) : null}
    </section>
  )
}
