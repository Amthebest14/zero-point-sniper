import type { InputMode } from '../store/useGameStore'

interface StartScreenProps {
  onSelect: (mode: InputMode) => void
}

export function StartScreen({ onSelect }: StartScreenProps) {
  return (
    <div className="start-screen">
      {/* Scanline overlay */}
      <div className="scanlines" />

      <div className="start-content">
        {/* Title */}
        <div className="title-block">
          <div className="title-eyebrow">BIOMETRIC MARKSMANSHIP</div>
          <h1 className="title-main">
            <span className="title-zero">ZERO</span>
            <span className="title-dash">—</span>
            <span className="title-point">POINT</span>
          </h1>
          <p className="title-tagline">Control your pulse. Control your shot.</p>
        </div>

        {/* Mode cards */}
        <div className="mode-grid">
          {/* Guest Mode */}
          <div className="mode-card mode-card--guest">
            <div className="mode-card-icon">◈</div>
            <div className="mode-card-label">GUEST MODE</div>
            <div className="mode-card-sub">Simulated BPM</div>
            <p className="mode-card-desc">
              Hold the <strong>Exhale / Hold Breath</strong> button to calm your sway.
              Release and your pulse spikes back. No camera required.
            </p>
            <button
              id="btn-guest-mode"
              className="mode-btn mode-btn--guest"
              onClick={() => onSelect('guest')}
            >
              ENTER — GUEST
            </button>
          </div>

          {/* Bio Mode */}
          <div className="mode-card mode-card--bio">
            <div className="mode-card-icon">♥</div>
            <div className="mode-card-label">BIO-MARKSMAN</div>
            <div className="mode-card-sub">Camera · Live BPM</div>
            <p className="mode-card-desc">
              Your real heart rate drives the scope sway. Breathe deep.
              Camera access required for biometric reading.
            </p>
            <button
              id="btn-bio-mode"
              className="mode-btn mode-btn--bio"
              onClick={() => onSelect('bio')}
            >
              ENTER — BIO
            </button>
          </div>
        </div>

        {/* Instructions */}
        <div className="start-instructions">
          <span>DOUBLE-TAP CANVAS</span>
          <span className="inst-sep">·</span>
          <span>OR TAP [FIRE] BUTTON</span>
          <span className="inst-sep">·</span>
          <span>ELIMINATE ALL 5 NODES</span>
        </div>
      </div>
    </div>
  )
}
