import { useRef } from 'react'
import { useGameStore } from './store/useGameStore'
import { useGameLoop } from './hooks/useGameLoop'
import { StartScreen } from './components/StartScreen'
import { GameCanvas } from './components/GameCanvas'
import { HUD } from './components/HUD'
import { HiddenVideo } from './components/HiddenVideo'
import { WinScreen } from './components/WinScreen'

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const videoRef  = useRef<HTMLVideoElement | null>(null)

  const gameState = useGameStore((s) => s.gameState)
  const inputMode = useGameStore((s) => s.inputMode)

  const { initGame, fireShot, startExhale, stopExhale } = useGameLoop(canvasRef, videoRef)

  const handlePlayAgain = () => {
    useGameStore.getState().reset()
    // Reset re-init guard so user can start fresh
    useGameStore.getState().setGameState('IDLE')
  }

  return (
    <>
      {/* Hidden video element always mounted so ref is available for bio boot */}
      <HiddenVideo videoRef={videoRef} />

      {/* State machine router */}
      {gameState === 'IDLE' && (
        <StartScreen onSelect={initGame} />
      )}

      {(gameState === 'PLAYING' || gameState === 'WIN') && (
        <>
          <GameCanvas canvasRef={canvasRef} />
          <HUD
            inputMode={inputMode}
            onFire={fireShot}
            onExhaleDown={startExhale}
            onExhaleUp={stopExhale}
          />
        </>
      )}

      {gameState === 'WIN' && (
        <WinScreen onPlayAgain={handlePlayAgain} />
      )}
    </>
  )
}
