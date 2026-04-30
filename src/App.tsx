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

  const { initGame, fireShot, startExhale, stopExhale, resetGame } = useGameLoop(canvasRef, videoRef)

  const handlePlayAgain = () => {
    resetGame()  // stops RAF, clears session, resets initializedRef → IDLE
  }

  return (
    <>
      {/* Hidden video element always mounted so ref is available for bio boot */}
      <HiddenVideo videoRef={videoRef} />

      {/*
        GameCanvas is ALWAYS mounted so canvasRef.current is populated
        before initGame() reads it. It is hidden (display:none) during IDLE.
      */}
      <GameCanvas canvasRef={canvasRef} visible={gameState !== 'IDLE'} />

      {/* State machine router */}
      {gameState === 'IDLE' && (
        <StartScreen onSelect={initGame} />
      )}

      {(gameState === 'PLAYING' || gameState === 'WIN') && (
        <HUD
          inputMode={inputMode}
          onFire={fireShot}
          onExhaleDown={startExhale}
          onExhaleUp={stopExhale}
        />
      )}

      {gameState === 'WIN' && (
        <WinScreen onPlayAgain={handlePlayAgain} />
      )}
    </>
  )
}
