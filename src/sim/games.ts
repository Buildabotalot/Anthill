import { sumo } from './minigames/sumo.ts'
import { cookie } from './minigames/cookie.ts'
export const games = { sumo, cookie }
export type GameId = keyof typeof games
