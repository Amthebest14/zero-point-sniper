import { create } from 'zustand'

export type GameState = 'IDLE' | 'PLAYING' | 'WIN'
export type InputMode = 'guest' | 'bio'

interface GameStore {
  gameState: GameState
  inputMode: InputMode | null
  currentBPM: number
  stability: number      // 0–100 %
  targetsLeft: number    // 0–5
  elapsedTime: number    // ms since PLAYING start

  setGameState:   (s: GameState) => void
  setInputMode:   (m: InputMode) => void
  setBPM:         (bpm: number) => void
  setStability:   (pct: number) => void
  setTargetsLeft: (n: number) => void
  setElapsedTime: (ms: number) => void
  reset:          () => void
}

const INITIAL: Pick<GameStore,
  'gameState' | 'inputMode' | 'currentBPM' | 'stability' | 'targetsLeft' | 'elapsedTime'
> = {
  gameState:   'IDLE',
  inputMode:   null,
  currentBPM:  90,
  stability:   40,
  targetsLeft: 5,
  elapsedTime: 0,
}

export const useGameStore = create<GameStore>((set) => ({
  ...INITIAL,

  setGameState:   (s) => set({ gameState: s }),
  setInputMode:   (m) => set({ inputMode: m }),
  setBPM:         (bpm) => set({ currentBPM: bpm }),
  setStability:   (pct) => set({ stability: pct }),
  setTargetsLeft: (n) => set({ targetsLeft: n }),
  setElapsedTime: (ms) => set({ elapsedTime: ms }),
  reset:          () => set({ ...INITIAL }),
}))
