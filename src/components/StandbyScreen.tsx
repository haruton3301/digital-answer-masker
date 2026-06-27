interface StandbyScreenProps {
  onStart: () => void
  error?: string | null
}

export function StandbyScreen({ onStart, error }: StandbyScreenProps) {
  return (
    <div className="standby-screen">
      <div className="standby-content">
        <h1>Digital Answer Masker</h1>
        <p className="standby-description">
          教科書や問題集をスマホのカメラで映し、選んだ色の文字だけをリアルタイムで隠します。
        </p>
        <button type="button" className="start-button" onClick={onStart}>
          カメラを開始
        </button>
        <p className="standby-hint">
          ブラウザがカメラへのアクセス許可を求めます。許可してください。
        </p>
        {error ? <p className="status-error">{error}</p> : null}
      </div>
    </div>
  )
}
