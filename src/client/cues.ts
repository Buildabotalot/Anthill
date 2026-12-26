// Decides what should be heard, from what changed since the last frame. sound.ts plays it.
import type { Arena } from '../sim/mini.ts'
import type { World } from '../sim/world.ts'

export type CueName='turn'|'drop'|'lift'|'build'|'charge'|'take'|'lost'|'tap'|'count'|'go'|'hit'|'fall'|'crumb'|'pop'|'dash'|'jump'|'point'|'hurt'|'win'|'lose'|'end'|'triumph'|'defeat'
export interface Cue { name:CueName; strength:number }
export interface Scene {
  world:World|null; arena:Arena|null
  // Ticks before the mini game starts, ants still to place, and who won the mini game once it's over.
  countdown:number; left:number; winner:string
  mine:(id:string)=>boolean
}
export function listener(){
  let old:Scene|undefined,turn=0,last='',owners:Record<string,string>={},stock=0,left=0,count=0,battle=false,over=false,ended=false
  let playing=false,seen=-1,scored=-99
  let ants:Record<string,{lives:number;dash:number;rise:boolean;score:number}>={}
  return (scene:Scene):Cue[]=>{
    const {world:s,arena:a,mine}=scene,cues:Cue[]=[],say=(name:CueName,strength=1)=>{cues.push({name,strength})}
    // Joining a match, or coming back to one, shouldn't play everything that already happened.
    const fresh=!old||!!old.world!==!!s
    old=scene
    if(s){
      const next=s.last?[s.turn,s.attacks,s.last.to,s.last.id,s.last.kept].join():''
      const spent=mine(s.active)?s.players[+s.active].stock.reduce((n,k)=>n+k,0):0
      if(!fresh){
        if(s.phase==='finished'&&!ended)say(mine(s.winner)?'triumph':'defeat')
        else if(s.turn!==turn&&mine(s.active))say('turn')
        else if(s.phase==='build'&&spent<stock)say('build')
        if(s.battle&&!battle)say('charge',s.battle.armies.some(v=>mine(v.id))?1:.4)
        if(next&&next!==last&&s.last){
          const was=owners[s.last.to],now=s.posts[s.last.to].owner
          if(was!==now)say(mine(now)?'take':mine(was)?'lost':'tap')
        }
        if(s.turn===turn&&scene.left!==left)say(scene.left<left?'drop':'lift',Math.min(8,scene.left))
      }
      if(fresh||next!==last)owners=Object.fromEntries(Object.entries(s.posts).map(([i,p])=>[i,p.owner]))
      turn=s.turn;last=next;stock=spent;left=scene.left;battle=!!s.battle;ended=s.phase==='finished'
    }else{turn=left=0;battle=ended=false}

    const beat=Math.ceil(scene.countdown/60)
    if(beat&&beat!==count)say('count')
    if(!beat&&count&&a)say('go')
    count=beat

    if(a){
      // An online duel can step back a little when the server corrects it.
      if(playing&&a.tick>=seen-60){
        let hit=0
        const kinds=new Set<'fall'|'crumb'|'pop'>()
        // Two sides of one collision, repeated frames and resent snapshots get one sound.
        for(const e of a.effects)if(e.tick>seen&&a.tick-e.tick<7){
          if(e.kind==='hit')hit=Math.max(hit,e.strength)
          else kinds.add(e.kind)
        }
        if(hit)say('hit',hit)
        for(const kind of kinds)say(kind)
        for(const p of a.ants){
          const was=ants[p.id],loud=mine(p.id)?1:.35
          if(!was)continue
          if(p.lives<was.lives&&mine(p.id))say('hurt')
          if(p.dash&&!was.dash)say('dash',loud)
          if(p.vh>0&&!p.falling&&!was.rise)say('jump',loud)
          // Distances climb all the time. Only whole points ring.
          const score=a.scores?.[p.id]??0
          if(score>was.score&&Number.isInteger(score)&&Number.isInteger(was.score)&&a.tick-scored>14){say('point',loud);scored=a.tick}
        }
        if(scene.winner&&!over)say(mine(scene.winner)?'win':a.ants.some(p=>mine(p.id))?'lose':'end')
        seen=Math.max(seen,a.tick)
      }else{seen=a.tick;scored=-99}
      playing=true
      ants=Object.fromEntries(a.ants.map(p=>[p.id,{lives:p.lives,dash:p.dash,rise:p.vh>0,score:a.scores?.[p.id]??0}]))
      over=!!scene.winner
    }else playing=over=false
    return cues
  }
}
