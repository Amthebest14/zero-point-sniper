import { useGameStore } from '../store/useGameStore'

function formatTime(ms: number): string {
  const totalS = Math.floor(ms / 1000)
  const m  = Math.floor(totalS / 60).toString().padStart(2, '0')
  const s  = (totalS % 60).toString().padStart(2, '0')
  const cs = Math.floor((ms % 1000) / 10).toString().padStart(2, '0')
  return `${m}:${s}.${cs}`
}

interface WinScreenProps {
  onPlayAgain: () => void
}

export function WinScreen({ onPlayAgain }: WinScreenProps) {
  const elapsedTime = useGameStore((s) => s.elapsedTime)

  return (
    <div className="win-overlay">
      <div className="win-card">
        <div className="win-icon">◎</div>
        <div className="win-eyebrow">MISSION COMPLETE</div>
        <h2 className="win-title">ZERO-POINT<br />ACHIEVED</h2>
        <p className="win-subtitle">All Corrupted Nodes eliminated.</p>

        <div className="win-time-block">
          <span className="win-time-label">ELAPSED TIME</span>
          <span className="win-time-value">{formatTime(elapsedTime)}</span>
        </div>

        <button
          id="btn-play-again"
          className="win-btn"
          onClick={onPlayAgain}
        >
          PLAY AGAIN
        </button>
      </div>
    </div>
  )
}
