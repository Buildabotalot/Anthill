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
import { sap } from './minigames/sap.ts'
import { tug } from './minigames/tug.ts'
import { hot } from './minigames/hot.ts'
import { pincer } from './minigames/pincer.ts'
import { scent } from './minigames/scent.ts'

const registry={sumo,cookie,tunnels,toss,hose,berry,crumb,drain,hoops,draw,twig,soccer,curl,jump,sprint,snail,bubble,tug,sap,hot,pincer,scent}
export type GameId=keyof typeof registry
export const games:Record<GameId,MiniGame<Arena>>=registry
// Keep one hold-and-release throw in the default bag. Practice and
// explicit category selections still include every registered game.
const all=Object.keys(registry) as GameId[]
export const rotation=all.filter((id):boolean=>id!=='hoops')
export function enabledGames(categories?:unknown){
  const matches=all.filter(id=>Array.isArray(categories)&&categories.includes(games[id].category))
  return matches.length&&matches.length<all.length?matches:[...rotation]
}

// These contests depend on hitting a short window on a shared clock.
export const timingGames=new Set<GameId>(['draw','sprint','snail','tug','jump','hose','twig','tunnels'])
