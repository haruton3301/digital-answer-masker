import type { RefObject, ChangeEvent } from 'react'

interface CameraViewProps {
  videoRef: RefObject<HTMLVideoElement | null>
  isStreaming: boolean
  error: string | null
  isSelectingColor: boolean
  selectedLabel: string
  sensitivity: number
  minArea: number
  dilation: number
  cameraFacingMode: 'user' | 'environment'
  onStart: () => void
  onStop: () => void
  onToggleColorPicker: () => void
  onSensitivityChange: (value: number) => void
  onMinAreaChange: (value: number) => void
  onDilationChange: (value: number) => void
  onCameraFacingModeChange: (value: 'user' | 'environment') => void
}

export function CameraView({
  videoRef,
  isStreaming,
  error,
  isSelectingColor,
  selectedLabel,
  sensitivity,
  minArea,
  dilation,
  cameraFacingMode,
  onStart,
  onStop,
  onToggleColorPicker,
  onSensitivityChange,
  onMinAreaChange,
  onDilationChange,
  onCameraFacingModeChange,
}: CameraViewProps) {
  const updateSensitivity = (event: ChangeEvent<HTMLInputElement>) => {
    onSensitivityChange(Number(event.target.value))
  }

  return (
    <section className="toolbar">
      <div className="toolbar-row">
        <button type="button" onClick={isStreaming ? onStop : onStart}>
          {isStreaming ? '停止' : 'カメラを開始'}
        </button>
        <button type="button" className="secondary" onClick={onToggleColorPicker}>
          {isSelectingColor ? '画面をタップ' : 'スポイト'}
        </button>
      </div>

      <div className="toolbar-row toolbar-meta">
        <span className="status-pill">{selectedLabel}</span>
        <label className="camera-select">
          <span>カメラ</span>
          <select value={cameraFacingMode} onChange={(e) => onCameraFacingModeChange(e.target.value as 'user' | 'environment')}>
            <option value="user">前カメラ</option>
            <option value="environment">背面カメラ</option>
          </select>
        </label>
      </div>

      <div className="tolerance-controls">
        <label>
          <div className="label-header">
            <span>検出感度</span>
            <span>{sensitivity}</span>
          </div>
          <input type="range" min="5" max="100" value={sensitivity} onChange={updateSensitivity} />
        </label>
      </div>

      <div className="tolerance-controls">
        <label>
          <div className="label-header">
            <span>最小矩形面積</span>
            <span>{minArea}</span>
          </div>
          <input type="range" min="5" max="200" step="5" value={minArea} onChange={(e) => onMinAreaChange(Number(e.target.value))} />
        </label>
      </div>

      <div className="tolerance-controls">
        <label>
          <div className="label-header">
            <span>膨張半径</span>
            <span>{dilation}</span>
          </div>
          <input type="range" min="0" max="8" step="1" value={dilation} onChange={(e) => onDilationChange(Number(e.target.value))} />
        </label>
      </div>

      <video ref={videoRef} autoPlay playsInline muted className="hidden-video" />
      {error ? <p className="status-error">{error}</p> : null}
    </section>
  )
}
