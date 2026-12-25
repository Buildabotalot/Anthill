// Registry of playable mini games and their shared lifecycle.
import { sumo } from './minigames/sumo.ts'
import { cookie } from './minigames/cookie.ts'
import type { Arena, MiniGame } from './mini.ts'

const registry={sumo,cookie}
export type GameId=keyof typeof registry
export const games:Record<GameId,MiniGame<Arena>>=registry
