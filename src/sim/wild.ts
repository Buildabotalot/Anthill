// Only a person fights a wild post in an arena. Practice and colony
// battles use the full clock. These are playable ticks, before overtime.
import type { Arena } from './mini.ts'
import type { GameId } from './games.ts'
import { HZ } from './random.ts'

const clocks:Partial<Record<GameId,number>>={
  hot:9,pincer:9,scent:9,sap:9,berry:19,bubble:9,crumb:12,drain:9,draw:15,snail:11,soccer:15,toss:14
}
export function clock(s:Arena,id:GameId,full:number){
  const seconds=s.short&&clocks[id]
  return seconds?seconds*HZ:full
}
