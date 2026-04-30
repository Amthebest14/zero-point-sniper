import { useRef, useCallback, useEffect } from 'react'
import { useGameStore } from '../store/useGameStore'
import type { InputMode } from '../store/useGameStore'
import {
  initEngineState,
  calcCrosshair,
  calcSwayAmplitude,
  tickTargets,
  tickParticles,
  spawnDeathParticles,
  checkCollision,
} from '../engine/gameEngine'
import type { EngineState } from '../engine/gameEngine'

// ─── createRppgSession import ─────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore – WASM package; types may not be perfect
import { createRppgSession } from '@elata-biosciences/rppg-web'

const SWAY_MAX_FOR_STABILITY = 60  // amplitude at which stability hits 0%

export function useGameLoop(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  videoRef:  React.RefObject<HTMLVideoElement | null>,
) {
  // ── Mutable refs — never cause React re-renders ───────────────────────────
  const engineRef       = useRef<EngineState | null>(null)
  const rafIdRef        = useRef<number>(0)
  const lastFrameTime   = useRef<number>(0)        // <── Fix #2: explicit delta tracking
  const lastBPMWrite    = useRef<number>(0)        // 30Hz gate for Zustand BPM writes
  const lastHudWrite    = useRef<number>(0)        // 4Hz gate for elapsedTime writes
  const startTimeRef    = useRef<number>(0)
  const initializedRef  = useRef<boolean>(false)
  const bpmSamplesRef   = useRef<number[]>([])     // 5-sample moving average buffer
  const streamRef       = useRef<MediaStream | null>(null)
  const sessionRef      = useRef<unknown>(null)
  const lastFireTime    = useRef<number>(0)        // double-tap gate (300ms)
  const exhaleHeldRef   = useRef<boolean>(false)   // Guest mode breath hold
  const guestBPMRef     = useRef<number>(90)       // Guest mode live BPM
  const inputModeRef    = useRef<InputMode | null>(null)

  // ── Draw ──────────────────────────────────────────────────────────────────
  function drawFrame(
    ctx: CanvasRenderingContext2D,
    engine: EngineState,
    bpm: number,
    now: number,
    W: number,
    H: number,
  ) {
    // 1. Clear
    ctx.clearRect(0, 0, W, H)

    // 2. Background void
    ctx.fillStyle = '#020609'
    ctx.fillRect(0, 0, W, H)

    // 3. Glowing grid
    ctx.strokeStyle = 'rgba(0,255,170,0.06)'
    ctx.lineWidth = 1
    const GRID = 60
    for (let x = 0; x < W; x += GRID) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke()
    }
    for (let y = 0; y < H; y += GRID) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
    }

    // 4. Particles
    for (const p of engine.particles) {
      const alpha = Math.min(1, p.life)
      ctx.globalAlpha = alpha
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5)
    }
    ctx.globalAlpha = 1

    // 5. Alive targets ("Corrupted Nodes")
    for (const t of engine.targets) {
      if (!t.alive) continue

      const pulse = Math.sin(now / 300) * 5
      const outerR = t.radius + pulse

      // Outer pulsing ring
      ctx.beginPath()
      ctx.arc(t.x, t.y, outerR, 0, Math.PI * 2)
      ctx.strokeStyle = '#ff2244'
      ctx.lineWidth = 2
      ctx.shadowBlur = 18
      ctx.shadowColor = '#ff2244'
      ctx.stroke()
      ctx.shadowBlur = 0

      // Inner radial fill
      const grad = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.radius)
      grad.addColorStop(0, 'rgba(255,34,68,0.9)')
      grad.addColorStop(1, 'rgba(34,0,17,0.95)')
      ctx.beginPath()
      ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2)
      ctx.fillStyle = grad
      ctx.fill()

      // X mark
      const s = t.radius * 0.5
      ctx.strokeStyle = 'rgba(255,180,180,0.7)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(t.x - s, t.y - s); ctx.lineTo(t.x + s, t.y + s)
      ctx.moveTo(t.x + s, t.y - s); ctx.lineTo(t.x - s, t.y + s)
      ctx.stroke()
    }

    // 6. Laser flash
    if (engine.laserLife > 0) {
      const { crosshairX: cx, crosshairY: cy } = engine
      ctx.globalAlpha = engine.laserLife
      const laserGrad = ctx.createLinearGradient(cx, H, cx, cy)
      laserGrad.addColorStop(0, 'rgba(0,238,255,0)')
      laserGrad.addColorStop(0.6, 'rgba(0,238,255,0.6)')
      laserGrad.addColorStop(1, 'rgba(0,238,255,1)')
      ctx.strokeStyle = laserGrad
      ctx.lineWidth = 1.5
      ctx.shadowBlur = 10
      ctx.shadowColor = '#00eeff'
      ctx.beginPath()
      ctx.moveTo(cx, H)
      ctx.lineTo(cx, cy)
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    }

    // 7. Base-pointer ghost (true aim point before sway)
    const { basePointerX: bx, basePointerY: by } = engine
    ctx.globalAlpha = 0.22
    ctx.beginPath()
    ctx.arc(bx, by, 8, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1

    // 8. Crosshair (actual sway-offset position)
    const { crosshairX: cx, crosshairY: cy } = engine
    const amp = calcSwayAmplitude(bpm)
    const isUnstable = amp > 40
    const chColor = isUnstable ? '#ffaa00' : '#00ffaa'

    ctx.strokeStyle = chColor
    ctx.lineWidth = 1.5
    ctx.shadowBlur = isUnstable ? 14 : 8
    ctx.shadowColor = chColor

    // Outer ring
    ctx.beginPath()
    ctx.arc(cx, cy, 20, 0, Math.PI * 2)
    ctx.stroke()

    // Tick marks (N/S/E/W)
    const TICK = 10
    const GAP  = 6
    const ticks = [
      [cx, cy - 20 - GAP, cx, cy - 20 - GAP - TICK],
      [cx, cy + 20 + GAP, cx, cy + 20 + GAP + TICK],
      [cx - 20 - GAP, cy, cx - 20 - GAP - TICK, cy],
      [cx + 20 + GAP, cy, cx + 20 + GAP + TICK, cy],
    ]
    for (const [x1, y1, x2, y2] of ticks) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    }

    // Center dot
    ctx.fillStyle = chColor
    ctx.beginPath()
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2)
    ctx.fill()

    ctx.shadowBlur = 0
  }

  // ── Fire shot ─────────────────────────────────────────────────────────────
  const fireShot = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return

    engine.laserLife = 1.0

    let hitCount = 0
    const { currentBPM: _bpm } = useGameStore.getState()

    for (const t of engine.targets) {
      if (!t.alive) continue
      if (checkCollision(engine.crosshairX, engine.crosshairY, t)) {
        t.alive = false
        hitCount++
        const shards = spawnDeathParticles(t)
        engine.particles.push(...shards)
      }
    }

    if (hitCount > 0) {
      const newLeft = engine.targets.filter((t) => t.alive).length
      useGameStore.getState().setTargetsLeft(newLeft)
    }
  }, [])

  // ── RAF Game Loop ──────────────────────────────────────────────────────────
  const gameLoop = useCallback(() => {
    const canvas = canvasRef.current
    const engine = engineRef.current
    if (!canvas || !engine) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const now = Date.now()

    // Fix #2: explicit delta time
    const deltaS = lastFrameTime.current
      ? Math.min((now - lastFrameTime.current) / 1000, 0.1)  // cap at 100ms to avoid spiral of death
      : 1 / 60
    lastFrameTime.current = now

    const W = canvas.width
    const H = canvas.height

    // ── Guest Mode BPM simulation ──────────────────────────────────────────
    if (inputModeRef.current === 'guest') {
      if (exhaleHeldRef.current) {
        guestBPMRef.current = Math.max(55, guestBPMRef.current - 12 * deltaS)
      } else {
        guestBPMRef.current = Math.min(110, guestBPMRef.current + 3 * deltaS)
      }
      // Throttle Zustand write to 30Hz
      if (now - lastBPMWrite.current >= 33) {
        lastBPMWrite.current = now
        useGameStore.getState().setBPM(Math.round(guestBPMRef.current))
      }
    }

    // Read BPM from store (bio BPM was already written there by onDiagnostics)
    const bpm = inputModeRef.current === 'guest'
      ? guestBPMRef.current
      : useGameStore.getState().currentBPM

    // ── Update crosshair ───────────────────────────────────────────────────
    const { cx, cy } = calcCrosshair(engine, bpm, now)
    engine.crosshairX = cx
    engine.crosshairY = cy

    // ── Tick world ─────────────────────────────────────────────────────────
    engine.targets   = tickTargets(engine.targets, bpm, W, H)
    engine.particles = tickParticles(engine.particles)
    engine.laserLife = Math.max(0, engine.laserLife - 0.08)

    // ── Stability HUD update (30Hz gate) ───────────────────────────────────
    if (now - lastBPMWrite.current >= 33) {
      const amp  = calcSwayAmplitude(bpm)
      const stab = Math.max(0, Math.round(100 - (amp / SWAY_MAX_FOR_STABILITY) * 100))
      useGameStore.getState().setStability(stab)
    }

    // ── Elapsed time HUD update (4Hz gate) ────────────────────────────────
    if (now - lastHudWrite.current >= 250) {
      lastHudWrite.current = now
      useGameStore.getState().setElapsedTime(now - startTimeRef.current)
    }

    // ── Check win condition ────────────────────────────────────────────────
    const allDead = engine.targets.every((t) => !t.alive)
    if (allDead) {
      useGameStore.getState().setElapsedTime(now - startTimeRef.current)
      useGameStore.getState().setGameState('WIN')
      drawFrame(ctx, engine, bpm, now, W, H)
      return  // stop the loop — no more RAF
    }

    // ── Draw ──────────────────────────────────────────────────────────────
    drawFrame(ctx, engine, bpm, now, W, H)

    rafIdRef.current = requestAnimationFrame(gameLoop)
  }, [canvasRef, fireShot])

  // ── Pointer move handler (the BoundingClientRect fix) ───────────────────
  const handlePointerMove = useCallback((e: PointerEvent) => {
    const canvas = canvasRef.current
    const engine = engineRef.current
    if (!canvas || !engine) return

    // Fix #1: getBoundingClientRect + scale mapping
    const rect   = canvas.getBoundingClientRect()
    const scaleX = canvas.width  / rect.width
    const scaleY = canvas.height / rect.height

    engine.basePointerX = (e.clientX - rect.left) * scaleX
    engine.basePointerY = (e.clientY - rect.top)  * scaleY
  }, [canvasRef])

  // ── Double-tap / double-click fire ────────────────────────────────────────
  const handlePointerDown = useCallback((e: PointerEvent) => {
    // Ignore if tapping HUD buttons (they have their own handlers)
    const target = e.target as HTMLElement
    if (target.tagName === 'BUTTON' || target.closest('button')) return

    const now = Date.now()
    if (now - lastFireTime.current < 300) {
      fireShot()
    }
    lastFireTime.current = now
  }, [fireShot])

  // ── Exhale button handlers ─────────────────────────────────────────────────
  const startExhale = useCallback(() => { exhaleHeldRef.current = true }, [])
  const stopExhale  = useCallback(() => { exhaleHeldRef.current = false }, [])

  // ── initGame ──────────────────────────────────────────────────────────────
  const initGame = useCallback(async (mode: InputMode) => {
    if (initializedRef.current) return
    initializedRef.current = true

    inputModeRef.current = mode
    useGameStore.getState().reset()
    useGameStore.getState().setInputMode(mode)

    if (mode === 'bio') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
        })
        streamRef.current = stream

        const video = videoRef.current
        if (!video) throw new Error('Video element not mounted')
        video.srcObject = stream
        await video.play()

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const session: any = await createRppgSession({
          video,
          onDiagnostics: () => {
            const now = Date.now()
            if (now - lastBPMWrite.current < 33) return
            lastBPMWrite.current = now

            // BPM lives on getMetrics(), NOT on the diagnostics object
            const rawBPM: number = session.getMetrics()?.bpm ?? 75
            bpmSamplesRef.current.push(rawBPM)
            if (bpmSamplesRef.current.length > 5) bpmSamplesRef.current.shift()
            const avg = bpmSamplesRef.current.reduce((s, v) => s + v, 0) / bpmSamplesRef.current.length
            useGameStore.getState().setBPM(Math.round(avg))
          },
        })
        sessionRef.current = session
        await session.start()
      } catch (err) {
        console.error('[Zero-Point] Bio mode failed:', err)
        // Graceful fallback: switch to guest mode
        inputModeRef.current = 'guest'
        useGameStore.getState().setInputMode('guest')
      }
    }

    // Init canvas & engine
    const canvas = canvasRef.current
    if (!canvas) {
      console.error('[Zero-Point] Canvas ref is null at initGame time')
      return
    }
    // Use the actual rendered size so pixel coords match layout coords
    canvas.width  = canvas.offsetWidth  || window.innerWidth
    canvas.height = canvas.offsetHeight || window.innerHeight

    engineRef.current = initEngineState(canvas.width, canvas.height)
    startTimeRef.current = Date.now()
    lastFrameTime.current = 0

    // Wire canvas events
    canvas.addEventListener('pointermove',  handlePointerMove)
    canvas.addEventListener('pointerdown',  handlePointerDown)

    useGameStore.getState().setGameState('PLAYING')
    rafIdRef.current = requestAnimationFrame(gameLoop)
  }, [canvasRef, videoRef, handlePointerMove, handlePointerDown, gameLoop])

  // ── resetGame — called by Play Again ─────────────────────────────────────
  const resetGame = useCallback(() => {
    cancelAnimationFrame(rafIdRef.current)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const session = sessionRef.current as any
    if (session) {
      try { session.stop()    } catch (_) {}
      try { session.dispose() } catch (_) {}
    }
    sessionRef.current = null
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    const canvas = canvasRef.current
    if (canvas) {
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerdown', handlePointerDown)
      // Clear the canvas so no ghost frame shows on restart
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    engineRef.current     = null
    initializedRef.current = false
    exhaleHeldRef.current  = false
    guestBPMRef.current    = 90
    bpmSamplesRef.current  = []
    useGameStore.getState().reset()
  }, [canvasRef, handlePointerMove, handlePointerDown])

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    return () => { resetGame() }
  }, [resetGame])

  return { initGame, fireShot, startExhale, stopExhale, resetGame }
}
