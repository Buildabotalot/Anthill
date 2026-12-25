// Registry of playable mini games and their shared lifecycle.
import { sumo } from './minigames/sumo.ts'
import { cookie } from './minigames/cookie.ts'
import { tunnels } from './minigames/tunnels.ts'
import { toss } from './minigames/toss.ts'
import type { Arena, MiniGame } from './mini.ts'

const registry={sumo,cookie,tunnels,toss}
export type GameId=keyof typeof registry
export const games:Record<GameId,MiniGame<Arena>>=registry
// New games are available in Practice while their head-to-head audit is open.
export const rotation:GameId[]=['sumo','cookie']
