import { useMemo, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import './App.css'
import { CameraView } from './components/CameraView'
import { ProcessedView } from './components/ProcessedView'
import { useCamera } from './hooks/useCamera'
import { DEFAULT_SENSITIVITY, sensitivityToTolerance } from './lib/colorMask'
import type {  MaskTarget } from './types'

function App() {
  const [isSelectingColor, setIsSelectingColor] = useState(false)
  const [maskTarget, setMaskTarget] = useState<MaskTarget | null>(null)
  const [sensitivity, setSensitivity] = useState(DEFAULT_SENSITIVITY)
  const [minArea, setMinArea] = useState(20)
  const [dilation, setDilation] = useState(3)
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user')

  const maskTolerance = useMemo(
    () => sensitivityToTolerance(sensitivity),
    [sensitivity],
  )

  const { videoRef, canvasRef, isStreaming, error, startCamera, stopCamera, sampleColorAtPoint } = useCamera(
    maskTarget,
    maskTolerance,
    isSelectingColor,
    cameraFacingMode,
    { minArea, dilation },
  )

  const selectedLabel = useMemo(() => {
    if (!maskTarget) {
      return '色未選択'
    }

    return `${maskTarget.label} (H${maskTarget.color.h} S${maskTarget.color.s} V${maskTarget.color.v})`
  }, [maskTarget])

  const handleToggleColorPicker = () => {
    setIsSelectingColor((current) => !current)
  }

  const handleSensitivityChange = (value: number) => {
    setSensitivity(value)
  }

  const handleMinAreaChange = (value: number) => setMinArea(value)
  const handleDilationChange = (value: number) => setDilation(value)
  const handleCameraFacingModeChange = (value: 'user' | 'environment') => setCameraFacingMode(value)

  const handleCanvasTap = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isSelectingColor) {
      return
    }

    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    const rect = canvas.getBoundingClientRect()
    const x = Math.round(((event.clientX - rect.left) / rect.width) * canvas.width)
    const y = Math.round(((event.clientY - rect.top) / rect.height) * canvas.height)

    const sample = sampleColorAtPoint(x, y)
    if (!sample) {
      return
    }

    const nextTarget: MaskTarget = {
      id: `${Date.now()}`,
      label: '選択色',
      color: sample,
      sensitivity,
    }

    setMaskTarget(nextTarget)
    setIsSelectingColor(false)
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Digital Answer Masker</h1>
      </header>
      <CameraView
        videoRef={videoRef}
        isStreaming={isStreaming}
        error={error}
        isSelectingColor={isSelectingColor}
        selectedLabel={selectedLabel}
        sensitivity={sensitivity}
        minArea={minArea}
        dilation={dilation}
        cameraFacingMode={cameraFacingMode}
        onStart={startCamera}
        onStop={stopCamera}
        onToggleColorPicker={handleToggleColorPicker}
        onSensitivityChange={handleSensitivityChange}
        onMinAreaChange={handleMinAreaChange}
        onDilationChange={handleDilationChange}
        onCameraFacingModeChange={handleCameraFacingModeChange}
      />

      <ProcessedView
        canvasRef={canvasRef}
        isStreaming={isStreaming}
        isSelectingColor={isSelectingColor}
        onCanvasTap={handleCanvasTap}
      />
    </main>
  )
}

export default App
