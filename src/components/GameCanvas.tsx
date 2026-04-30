import React, { useEffect } from 'react'

interface GameCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>
}

export function GameCanvas({ canvasRef }: GameCanvasProps) {
  // Keep canvas pixel dimensions synced to viewport on resize
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resize = () => {
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [canvasRef])

  return (
    <canvas
      ref={canvasRef}
      id="game-canvas"
      style={{
        position:    'fixed',
        inset:       0,
        display:     'block',
        touchAction: 'none',   // prevents scroll hijack on mobile
        cursor:      'none',   // hide OS cursor; we draw our own crosshair
      }}
    />
  )
}
