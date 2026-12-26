// Every sound and all the music, made in code while you play. Nothing is loaded from a file.
import type { Cue } from './cues.ts'

export type Tune='yard'|'duel'
export const volume={effects:6,music:4}
for(const key of ['effects','music'] as const)try{volume[key]=+(localStorage.getItem('sound-'+key)??volume[key])}catch{}
const loud=(v:number)=>(v/9)**1.6

export function rig(ctx:BaseAudioContext){
  const out=ctx.createDynamicsCompressor()
  out.threshold.value=-14;out.ratio.value=5;out.attack.value=.004;out.release.value=.18
  // Rounds off the loudest peaks, so a pile of hits never crackles.
  const soft=ctx.createWaveShaper()
  soft.curve=Float32Array.from({length:1025},(_,i)=>.92*Math.tanh((i/512-1)*2.2))
  const half=ctx.createGain();half.gain.value=.5
  out.connect(half);half.connect(soft);soft.connect(ctx.destination)
  const gain=(to:AudioNode,value:number)=>{const g=ctx.createGain();g.gain.value=value;g.connect(to);return g}
  const effects=gain(gain(out,1.9),1),music=gain(gain(out,3.2),1),duck=gain(music,1)
  const hiss=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),grain=hiss.getChannelData(0)
  for(let i=0;i<grain.length;i++)grain[i]=Math.random()*2-1
  // Outdoors: a short, soft echo.
  const room=ctx.createBuffer(2,ctx.sampleRate*1.4,ctx.sampleRate)
  for(const side of [0,1]){
    const tail=room.getChannelData(side)
    for(let i=0;i<tail.length;i++)tail[i]=(Math.random()*2-1)*(1-i/tail.length)**4*.5
  }
  const echo=ctx.createConvolver();echo.buffer=room;echo.connect(gain(out,.32))
  const wetEffects=gain(echo,.35),wetMusic=gain(echo,.6)
  effects.connect(wetEffects);music.connect(wetMusic)

  function envelope(to:AudioNode,at:number,level:number,length:number,attack=.004){
    const g=ctx.createGain()
    g.gain.setValueAtTime(0,at)
    g.gain.linearRampToValueAtTime(level,at+attack)
    g.gain.exponentialRampToValueAtTime(.0001,at+attack+length)
    g.connect(to)
    return g
  }
  function tone(to:AudioNode,at:number,from:number,till:number,length:number,level:number,type:OscillatorType='sine',attack?:number){
    const o=ctx.createOscillator();o.type=type
    o.frequency.setValueAtTime(from,at)
    if(till!==from)o.frequency.exponentialRampToValueAtTime(till,at+length)
    o.connect(envelope(to,at,level,length,attack));o.start(at);o.stop(at+length+.1)
  }
  function noise(to:AudioNode,at:number,type:BiquadFilterType,from:number,till:number,length:number,level:number,q=.8,attack?:number){
    const n=ctx.createBufferSource(),f=ctx.createBiquadFilter()
    n.buffer=hiss;f.type=type;f.Q.value=q
    f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(till,at+length)
    n.connect(f);f.connect(envelope(to,at,level,length,attack));n.start(at,Math.random());n.stop(at+length+.1)
  }
  // A thumb piano: a clear note, a brighter one that fades fast, and the tap of the thumb.
  function pluck(to:AudioNode,at:number,note:number,level:number,length=1.1){
    const f=440*2**((note-69)/12)
    tone(to,at,f,f,length,level);tone(to,at,f*2,f*2,length*.35,level*.22);tone(to,at,f*5.4,f*5.4,.05,level*.12)
  }
  const chime=(notes:number[],gap:number,level:number,length=.8)=>(at:number)=>notes.forEach((n,i)=>pluck(effects,at+i*gap,n,level,length))
  const makes:Record<Cue['name'],(at:number,k:number)=>void>={
    turn:chime([72,79],.13,.3),
    drop:(at,k)=>{pluck(effects,at,84-Math.min(8,k)*2,.32,.22);noise(effects,at,'lowpass',500,200,.07,.8)},
    lift:at=>tone(effects,at,420,640,.08,.22),
    build:at=>{for(const t of [0,.1])noise(effects,at+t,'bandpass',900,500,.06,.7,2);pluck(effects,at+.2,79,.24,.4)},
    charge:(at,k)=>{
      // Lots of small feet, then a drum.
      for(let i=0;i<9;i++)noise(effects,at+i*.045,'bandpass',2200,1500,.025,(.1+i*.02)*k,3)
      tone(effects,at+.42,110,48,.4,.6*k)
    },
    take:chime([67,72,76],.085,.32),
    lost:chime([67,63,60],.11,.28),
    tap:at=>pluck(effects,at,60,.12,.3),
    count:at=>tone(effects,at,520,520,.13,.55,'triangle'),
    go:at=>{tone(effects,at,780,780,.36,.55,'triangle');tone(effects,at,1170,1170,.3,.2)},
    hit:(at,k)=>{
      tone(effects,at,210-70*k,52,.1+.16*k,.3+.6*k)
      noise(effects,at,'lowpass',900+2600*k,240,.05+.1*k,.25+.55*k)
    },
    fall:at=>{tone(effects,at,620,130,.42,.42,'triangle');noise(effects,at+.36,'lowpass',420,120,.16,.5)},
    crumb:at=>{for(let i=0;i<3;i++)noise(effects,at+i*.028+Math.random()*.012,'bandpass',1700+Math.random()*1500,900,.035,.95,2.5)},
    pop:at=>{tone(effects,at,320,1300,.07,.5);noise(effects,at+.05,'highpass',3000,4000,.04,.25)},
    dash:(at,k)=>noise(effects,at,'bandpass',700,2400,.17,.95*k,1.4,.03),
    jump:(at,k)=>tone(effects,at,240,470,.12,.36*k),
    point:(at,k)=>{pluck(effects,at,84,.26*k,.35);pluck(effects,at+.06,91,.2*k,.35)},
    hurt:at=>{tone(effects,at,330,150,.26,.42,'triangle');tone(effects,at+.02,247,112,.28,.32,'triangle')},
    win:chime([67,72,76,79,84],.09,.32,1),
    lose:chime([64,60,57,52],.15,.28,.8),
    end:chime([67,64],.14,.18),
    triumph:at=>{
      for(const [i,chord] of [[60,64,67],[65,69,72],[67,71,74],[72,76,79,84]].entries())for(const n of chord)pluck(effects,at+i*.26,n,.15,i===3?2:.6)
      tone(effects,at+.78,98,49,.6,.3)
    },
    defeat:chime([64,63,60,57,53],.22,.26,1.2)
  }

  // Four chords a line, with a short melody that comes back twice before a new one is made up.
  const scale=[0,2,4,7,9],tunes={
    yard:{beat:60/80/2,chords:[[48,64,67],[45,60,64],[41,60,65],[43,62,67]],level:1},
    duel:{beat:60/132/2,chords:[[45,60,64],[41,60,65],[48,64,67],[43,59,62]],level:.95}
  }
  const phrase=(busy:number)=>{
    let i=2+Math.floor(Math.random()*4)
    return Array.from({length:8},(_,step)=>{
      i=Math.max(0,Math.min(8,i+Math.floor(Math.random()*5)-2))
      return Math.random()<(step%2?busy*.6:busy)?i:-1
    })
  }
  let tune:Tune|undefined,bus:GainNode|undefined,step=0,next=0,lines:number[][]=[]
  function play(kind:Tune,until:number){
    const now=ctx.currentTime
    if(kind!==tune){
      bus?.gain.setTargetAtTime(0,now,.25)
      if(bus){const old=bus;setTimeout(()=>old.disconnect(),2500)}
      tune=kind;bus=gain(duck,tunes[kind].level);step=0;next=now+.15
    }
    // After a pause or a hidden tab, carry on from now.
    if(next<now)next=now+.05
    const {beat,chords}=tunes[kind],to=bus!
    for(;next<until;next+=beat,step++){
      const at=next,i=step%8,bar=step>>3,[root,...rest]=chords[bar%4]
      if(step%128===0)lines=[phrase(kind==='duel'?.75:.55),phrase(kind==='duel'?.8:.6)]
      const n=lines[bar%4===2?1:0]?.[i]??-1
      // The first bars are chords alone, so a new tune eases in.
      if(n>=0&&step>=16)pluck(to,at,60+12*Math.floor(n/5)+scale[n%5],kind==='duel'?.13:.15,kind==='duel'?.45:1.2)
      if(kind==='yard'){
        if(!i)for(const note of rest){
          const f=440*2**((note-69)/12)
          tone(to,at,f,f,beat*8,.035,'triangle',.7)
        }
        if(i===0||i===5)pluck(to,at,root,i?.1:.17,.9)
        // A bird somewhere in the garden.
        if(i===3&&Math.random()<.16){
          const high=2700+Math.random()*1500
          for(let c=0;c<2+Math.random()*3;c++)tone(to,at+c*.13,high,high*(1.15+Math.random()*.2),.07,.016)
        }
      }else{
        if(i===0||i===3||i===4)tone(to,at,120,46,.16,.34)
        if(i===2||i===6)noise(to,at,'bandpass',1500,1100,.07,.13,1.2)
        noise(to,at,'highpass',6500,7500,.03,i%2?.035:.06)
        if(i!==1&&i!==5)tone(to,at,440*2**((root-12-69)/12),440*2**((root-12-69)/12),beat*.9,.17,'triangle')
        if(i===0||i===3||i===6)for(const note of rest)pluck(to,at,note,.045,.25)
      }
    }
  }
  return {
    effects,music,play,
    cue({name,strength}:Cue,at=ctx.currentTime){
      makes[name](at,strength)
      // The music steps back for the big moments.
      if(['win','lose','triumph','defeat','go'].includes(name)){
        duck.gain.cancelScheduledValues(at);duck.gain.setTargetAtTime(.3,at,.05);duck.gain.setTargetAtTime(1,at+(name==='go'?.4:1.4),.5)
      }
    },
    step(at=ctx.currentTime){noise(effects,at,'bandpass',1900,1300,.022,.5,3)},
    pick(at=ctx.currentTime){pluck(effects,at,76,.13,.16)}
  }
}

let live:ReturnType<typeof rig>|undefined,ctx:AudioContext|undefined
// Browsers stay silent until the first key or click.
function wake(){
  if(!ctx)try{ctx=new AudioContext({latencyHint:'interactive'});live=rig(ctx);apply()}catch{return}
  if(ctx.state==='suspended')void ctx.resume().catch(()=>{})
}
for(const type of ['pointerdown','keydown'])addEventListener(type,wake,{capture:true})
addEventListener('visibilitychange',()=>{if(document.hidden)void ctx?.suspend();else if(ctx)void ctx.resume().catch(()=>{})})
function apply(){
  if(!live||!ctx)return
  live.effects.gain.setTargetAtTime(loud(volume.effects),ctx.currentTime,.03)
  live.music.gain.setTargetAtTime(loud(volume.music),ctx.currentTime,.03)
}
export function setVolume(key:keyof typeof volume,value:number){
  volume[key]=Math.max(0,Math.min(9,value));apply()
  try{localStorage.setItem('sound-'+key,String(volume[key]))}catch{}
}
export function hear(cues:Cue[],tune:Tune){
  if(!live||ctx?.state!=='running')return
  if(volume.effects)for(const c of cues)live.cue(c)
  if(volume.music)live.play(tune,ctx.currentTime+.3)
}
export const stepSound=()=>{if(ctx?.state==='running')live?.step()}
export const pickSound=()=>{if(ctx?.state==='running')live?.pick()}
