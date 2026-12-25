// Registry of playable mini games and their shared lifecycle.
import { sumo } from './minigames/sumo.ts'
import { cookie } from './minigames/cookie.ts'
import { tunnels } from './minigames/tunnels.ts'
import { toss } from './minigames/toss.ts'
import type { Arena, MiniGame } from './mini.ts'
import { hose } from './minigames/hose.ts'
import { berry } from './minigames/berry.ts'
import { crumb } from './minigames/crumb.ts'
import { drain } from './minigames/drain.ts'
import { hoops } from './minigames/hoops.ts'
import { draw } from './minigames/draw.ts'
import { twig } from './minigames/twig.ts'
import { soccer } from './minigames/soccer.ts'
import { curl } from './minigames/curl.ts'
import { jump } from './minigames/jump.ts'
import { sprint } from './minigames/sprint.ts'
import { snail } from './minigames/snail.ts'
import { bubble } from './minigames/bubble.ts'
import { tug } from './minigames/tug.ts'

const registry={sumo,cookie,tunnels,toss,hose,berry,crumb,drain,hoops,draw,twig,soccer,curl,jump,sprint,snail,bubble,tug}
export type GameId=keyof typeof registry
export const games:Record<GameId,MiniGame<Arena>>=registry
// Registration also puts the game in local and authoritative room draws.
const waiting:GameId[]=[]
export const rotation=(Object.keys(registry) as GameId[]).filter(id=>!waiting.includes(id))
export function enabledGames(categories?:unknown){
  const matches=rotation.filter(id=>Array.isArray(categories)&&categories.includes(games[id].category))
  return matches.length?matches:[...rotation]
}
