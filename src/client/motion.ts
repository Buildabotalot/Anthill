// Presentation timing in seconds. Simulation deadlines remain authoritative.
import './motion.css'
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
export const reduced=()=>reduce.matches
export const duration={pick:.15,ant:.7,view:1.3,screen:.6,fight:.45,pause:.25,text:.25,count:.3,land:.6}
export function ease(u:number){
  u=Math.max(0,Math.min(1,u))
  return u*u*(3-2*u)
}
export function progress(elapsed:number,kind:keyof typeof duration){
  return reduced()?1:ease(elapsed/duration[kind])
}
function fade(el:Element,kind:keyof typeof duration){
  el.animate([{opacity:0},{}],{duration:reduced()?90:duration[kind]*1000,easing:'ease-in-out'})
}
const counters=new WeakMap<Node,{target:string;frame:number}>()
function words(node:Node,next:string){
  const parent=node.parentElement!,old=node.textContent??''
  // A camera move can refresh the HUD every frame. Keep the original
  // deadline unless the actual target changes, even during a reversal.
  const pending=counters.get(node)
  if(pending){
    if(next===pending.target&&!reduced())return
    cancelAnimationFrame(pending.frame)
    counters.delete(node)
  }
  if(old===next)return
  if(!reduced()&&parent.matches('.who td,.post span,.stock span,.cue .n')&&/^\d+$/.test(old)&&/^\d+$/.test(next)&&Math.abs(+next- +old)>1){
    const start=performance.now()
    const counter={target:next,frame:0}
    function step(time:number){
      const t=progress((time-start)/1000,'count')
      node.textContent=String(Math.round(+old+(+next- +old)*t))
      if(t<1&&parent.isConnected)counter.frame=requestAnimationFrame(step)
      else counters.delete(node)
    }
    counters.set(node,counter)
    counter.frame=requestAnimationFrame(step)
    return
  }
  node.textContent=next
  if(parent.matches('[data-caption]')){
    const previous=parent.previousElementSibling!
    previous.setAttribute('data-title',old)
    previous.animate([{opacity:1},{opacity:0}],{duration:reduced()?90:duration.text*1000,easing:'ease-in-out'})
    fade(parent,'text')
  }else if(parent.matches('.cue h2,.cue p,.picker .big.dim,.tip'))fade(parent,'text')
}
// Keep active controls, focus, and animated numbers alive across HUD refreshes.
function sync(node:Element,source:Element){
  // During a name change an unrelated caste change can refresh the same row.
  if(source.hasAttribute('data-outgoing'))return
  for(const name of node.getAttributeNames())if(!source.hasAttribute(name)&&name!=='class')node.removeAttribute(name)
  for(const {name,value} of source.attributes){
    const v=name==='class'&&node.classList.contains('picked')?value+' picked':value
    if(node.getAttribute(name)!==v)node.setAttribute(name,v)
  }
  if(!source.hasAttribute('class')&&node.hasAttribute('class')&&!node.classList.contains('picked'))node.removeAttribute('class')
  if(node.matches('#rolling,#pileTime'))return
  for(let i=0;i<source.childNodes.length;i++){
    const a=node.childNodes[i],b=source.childNodes[i]
    if(!a)node.appendChild(b.cloneNode(true))
    else if(a.nodeName!==b.nodeName||a instanceof Element&&b instanceof Element&&a.getAttribute('data-cmd')!==b.getAttribute('data-cmd')){
      node.replaceChild(b.cloneNode(true),a)
    }else if(a instanceof Element&&b instanceof Element)sync(a,b)
    else words(a,b.textContent??'')
  }
  while(node.childNodes.length>source.childNodes.length)node.lastChild!.remove()
}
// Lobby and title scenes only draw on a change. Save that frame while
// WebGL still owns it, then dissolve it over the destination without
// delaying input or copying pixels during walking and duels.
const stills=new Set(['menu','setup','online','room'])
let still:HTMLCanvasElement|undefined,leaving:HTMLCanvasElement|undefined
function copy(world:HTMLCanvasElement,to=document.createElement('canvas')){
  to.style.pointerEvents='none'
  to.setAttribute('aria-hidden','true')
  to.width=world.width;to.height=world.height
  to.getContext('2d')?.drawImage(world,0,0)
  return to
}
function melt(root:Element,layer:HTMLCanvasElement,seconds:number){
  leaving?.remove()
  leaving=layer
  root.before(layer)
  const fade=layer.animate([{opacity:1},{opacity:0}],{
    duration:reduced()?90:seconds*1000,easing:'ease-in-out',fill:'forwards'
  })
  fade.onfinish=()=>{layer.remove();if(leaving===layer)leaving=undefined}
}
// Fades from what was just drawn to whatever is drawn next. Call it right after drawing, before the browser clears the picture.
export function dissolve(){
  const world=document.querySelector<HTMLCanvasElement>('#world'),root=document.querySelector('#ui')
  if(world&&root)melt(root,copy(world),duration.fight)
}
function crossfade(root:HTMLElement,last:string|undefined,screen:string){
  if(last!==screen){
    if(still){melt(root,still,duration.screen);still=undefined}
  }
  if(!stills.has(screen))return
  const world=document.querySelector<HTMLCanvasElement>('#world')
  if(!world)return
  still=copy(world,still)
}
// Each screen shades the picture differently behind its words. One shade fades out as the next fades in.
function reshade(root:HTMLElement,shade:string,strength:string){
  if(getComputedStyle(root,'::before').background===shade)return
  const time={duration:reduced()?90:duration.screen*1000,easing:'ease-in-out'}
  root.style.setProperty('--last-shade',shade)
  root.animate([{opacity:strength},{opacity:0}],{...time,pseudoElement:'::after'})
  root.animate([{opacity:0},{}],{...time,pseudoElement:'::before'})
}
const staging=document.createElement('main')
let prev=''
export function present(root:HTMLElement,screen:string,html:string){
  const last=document.body.dataset.screen
  if(last===screen&&html===prev&&root.childElementCount)return
  prev=html
  crossfade(root,last,screen)
  if(last===screen&&screen!=='online'&&screen!=='room'){
    for(const a of staging.getAttributeNames())staging.removeAttribute(a)
    staging.innerHTML=html
    // The target main owns its id, navigation step and delegated handlers.
    for(const {name,value} of root.attributes)staging.setAttribute(name,value)
    sync(root,staging)
    return
  }
  const pause=screen==='pause'||last==='pause'
  if(screen==='pause'){
    root.style.setProperty('--under-pause',getComputedStyle(root,'::before').background)
    root.style.setProperty('--pause-time',reduced()?'90ms':duration.pause+'s')
  }
  const old=getComputedStyle(root,'::before'),shade=old.background,strength=old.opacity
  document.body.dataset.screen=screen
  root.innerHTML=html
  if(last!==screen&&!pause)reshade(root,shade,strength)
  if(pause){
    for(const child of root.children)fade(child,'pause')
  }else if(last&&last!==screen&&!['duel','dive','brief','result','return'].includes(screen))
    // The shade behind the words stays, so the picture doesn't flash.
    for(const child of root.children)fade(child,'screen')
}
