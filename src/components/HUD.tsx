import { useGameStore } from '../store/useGameStore'

interface HUDProps {
  inputMode:   'guest' | 'bio' | null
  onFire:      () => void
  onExhaleDown: () => void
  onExhaleUp:   () => void
}

function formatTime(ms: number): string {
  const totalS = Math.floor(ms / 1000)
  const m  = Math.floor(totalS / 60).toString().padStart(2, '0')
  const s  = (totalS % 60).toString().padStart(2, '0')
  const cs = Math.floor((ms % 1000) / 10).toString().padStart(2, '0')
  return `${m}:${s}.${cs}`
}

export function HUD({ inputMode, onFire, onExhaleDown, onExhaleUp }: HUDProps) {
  const currentBPM  = useGameStore((s) => s.currentBPM)
  const stability   = useGameStore((s) => s.stability)
  const targetsLeft = useGameStore((s) => s.targetsLeft)
  const elapsedTime = useGameStore((s) => s.elapsedTime)

  const eliminated = 5 - targetsLeft
  const stabilityColor = stability >= 70 ? '#00ffaa' : stability >= 40 ? '#ffaa00' : '#ff2244'
  const bpmWarning = currentBPM >= 85

  return (
    <div className="hud-overlay" id="hud-overlay">
      {/* ── Top-left telemetry ──────────────────────── */}
      <div className="hud-panel hud-panel--tl">
        <div className="hud-row">
          <span className="hud-label">HEART RATE</span>
          <span className={`hud-value hud-bpm ${bpmWarning ? 'hud-bpm--warn' : ''}`}>
            {Math.round(currentBPM)} <span className="hud-unit">BPM</span>
            <span className="hud-heart">♥</span>
          </span>
        </div>

        <div className="hud-row hud-row--mt">
          <span className="hud-label">SCOPE STABILITY</span>
          <div className="stability-bar-wrap">
            <div
              className="stability-bar-fill"
              style={{
                width: `${stability}%`,
                background: stabilityColor,
                boxShadow: `0 0 8px ${stabilityColor}`,
              }}
            />
          </div>
          <span className="hud-value" style={{ color: stabilityColor }}>
            {stability}%
          </span>
        </div>

        <div className="hud-row hud-row--mt">
          <span className="hud-label">TARGETS REMAINING</span>
          <span className="hud-value">{targetsLeft} / 5</span>
        </div>

        <div className="hud-row hud-row--mt">
          <span className="hud-label">TIME</span>
          <span className="hud-value hud-timer">{formatTime(elapsedTime)}</span>
        </div>
      </div>

      {/* ── Top-right badge ─────────────────────────── */}
      <div className="hud-panel hud-panel--tr">
        <div className="hud-mode-badge">
          {inputMode === 'bio' ? '● BIO-MARKSMAN' : '◈ GUEST MODE'}
        </div>
        <div className="hud-kills">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={`hud-kill-pip ${i < eliminated ? 'hud-kill-pip--done' : ''}`}>
              ✦
            </span>
          ))}
        </div>
      </div>

      {/* ── Bottom controls ──────────────────────────── */}
      <div className="hud-bottom">
        {inputMode === 'guest' && (
          <button
            id="btn-exhale"
            className="hud-btn hud-btn--exhale"
            onPointerDown={onExhaleDown}
            onPointerUp={onExhaleUp}
            onPointerLeave={onExhaleUp}
          >
            <span className="btn-icon">⇓</span> EXHALE / HOLD BREATH
          </button>
        )}

        <button
          id="btn-fire"
          className="hud-btn hud-btn--fire"
          onClick={onFire}
        >
          <span className="btn-icon">⊕</span> FIRE
        </button>
      </div>
    </div>
  )
}
