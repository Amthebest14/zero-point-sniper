// ─── Constants ────────────────────────────────────────────────────────────────
export const TARGET_COUNT   = 5
export const TARGET_RADIUS  = 24
export const CROSSHAIR_HIT  = 12   // px, hit-test radius for crosshair tip
export const BASE_SPEED     = 1.8  // px/frame at 60fps
export const SWAY_FREQ      = 200  // ms per radian (approved value)
export const PARTICLE_COUNT = 20

// ─── Types ────────────────────────────────────────────────────────────────────
export interface Target {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  alive: boolean
  nudgeTimer: number  // frames until next direction nudge
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number    // 1 → 0
  color: string
}

export interface EngineState {
  basePointerX: number
  basePointerY: number
  crosshairX: number
  crosshairY: number
  targets: Target[]
  particles: Particle[]
  laserLife: number    // 1 → 0 (fades over ~12 frames)
}

// ─── Initializer ──────────────────────────────────────────────────────────────
export function initEngineState(W: number, H: number): EngineState {
  const cx = W / 2
  const cy = H / 2
  const margin = 150
  const targets: Target[] = []

  for (let i = 0; i < TARGET_COUNT; i++) {
    const angle = (i / TARGET_COUNT) * Math.PI * 2
    const rx = margin + Math.random() * (W - margin * 2)
    const ry = margin + Math.random() * (H - margin * 2)
    const speed = BASE_SPEED * (0.7 + Math.random() * 0.6)
    targets.push({
      id: i,
      x: rx,
      y: ry,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: TARGET_RADIUS,
      alive: true,
      nudgeTimer: Math.floor(40 + Math.random() * 80),
    })
  }

  return {
    basePointerX: cx,
    basePointerY: cy,
    crosshairX:   cx,
    crosshairY:   cy,
    targets,
    particles:    [],
    laserLife:    0,
  }
}

// ─── Sway Math ────────────────────────────────────────────────────────────────
export function calcSwayAmplitude(bpm: number): number {
  return Math.max(0, (bpm - 60) * 1.5)
}

export function calcCrosshair(
  state: EngineState,
  bpm: number,
  now: number,
): { cx: number; cy: number } {
  const amp = calcSwayAmplitude(bpm)
  const cx  = state.basePointerX + Math.sin(now / SWAY_FREQ) * amp
  const cy  = state.basePointerY + Math.cos((now / SWAY_FREQ) * 0.7) * amp * 0.6
  return { cx, cy }
}

// ─── Target Speed Dilation ───────────────────────────────────────────────────
export function calcTargetSpeedMult(bpm: number): number {
  return bpm < 70 ? 0.5 : 1.0
}

// ─── Tick Targets ────────────────────────────────────────────────────────────
export function tickTargets(
  targets: Target[],
  bpm: number,
  W: number,
  H: number,
): Target[] {
  const mult = calcTargetSpeedMult(bpm)
  return targets.map((t) => {
    if (!t.alive) return t

    let { x, y, vx, vy, nudgeTimer } = t

    // Erratic direction nudge
    nudgeTimer--
    if (nudgeTimer <= 0) {
      const angle  = Math.random() * Math.PI * 2
      const speed  = BASE_SPEED * (0.7 + Math.random() * 0.6)
      vx = Math.cos(angle) * speed
      vy = Math.sin(angle) * speed
      nudgeTimer = Math.floor(40 + Math.random() * 80)
    }

    // Advance position with dilation
    x += vx * mult
    y += vy * mult

    // Bounce off walls
    if (x - t.radius < 0)  { x = t.radius;     vx = Math.abs(vx) }
    if (x + t.radius > W)  { x = W - t.radius; vx = -Math.abs(vx) }
    if (y - t.radius < 0)  { y = t.radius;     vy = Math.abs(vy) }
    if (y + t.radius > H)  { y = H - t.radius; vy = -Math.abs(vy) }

    return { ...t, x, y, vx, vy, nudgeTimer }
  })
}

// ─── Particle System ─────────────────────────────────────────────────────────
const PARTICLE_COLORS = ['#00ffaa', '#ff2244', '#ffffff', '#00eeff', '#ffaa00']

export function spawnDeathParticles(target: Target): Particle[] {
  const particles: Particle[] = []
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 1.5 + Math.random() * 4
    particles.push({
      x:     target.x,
      y:     target.y,
      vx:    Math.cos(angle) * speed,
      vy:    Math.sin(angle) * speed,
      life:  1.0,
      color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
    })
  }
  return particles
}

export function tickParticles(particles: Particle[]): Particle[] {
  return particles
    .map((p) => ({
      ...p,
      x:    p.x + p.vx,
      y:    p.y + p.vy,
      vx:   p.vx * 0.96,
      vy:   p.vy * 0.96,
      life: p.life - 0.025,
    }))
    .filter((p) => p.life > 0)
}

// ─── Collision ───────────────────────────────────────────────────────────────
export function checkCollision(cx: number, cy: number, target: Target): boolean {
  const dx = cx - target.x
  const dy = cy - target.y
  return Math.sqrt(dx * dx + dy * dy) < target.radius + CROSSHAIR_HIT
}
