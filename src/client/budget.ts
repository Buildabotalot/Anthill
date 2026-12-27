// Seconds throughout. Measure the display on every animation callback, including
// the menu and idle frames. Only frames we actually draw count against the GPU.
export const lowest=1.25
const full=2,windowSeconds=1.8
export function budget(){
  let ratio=full,hz=60,fast=0,locked=false,previous=-1,shown=-1
  let span=0,count=0,late=0,bad=0,initial=0,limited=0,pending=0
  const reset=()=>{span=count=late=0}
  function refresh(dt:number){
    // Several real 120 Hz intervals distinguish a fast panel from timestamp noise.
    if(hz===120)return
    fast=dt>.006&&dt<.011?fast+1:Math.max(0,fast-1)
    if(fast>=6){hz=120;bad=limited=0;reset()}
  }
  function due(now:number){
    if(previous>=0)refresh(now-previous)
    previous=now
    // Anchor to the last presentation. A missed callback is already a wait,
    // so do not blindly skip every other callback.
    if(locked&&now-shown<1.5/120)return false
    shown=now
    return true
  }
  function apply(still:boolean){
    if(!pending||!still)return
    ratio=pending;pending=0;reset()
  }
  function frame(dt:number,still=true){
    if(previous<0)refresh(dt)
    if(pending){apply(still);return}
    if(!(dt>0)||dt>.25){reset();return}
    const rate=locked?60:hz
    span+=dt;count++
    if(dt>1.45/rate)late++
    if(span<windowSeconds)return
    const misses=late/count,mean=span/count
    reset()
    // A background cap (for example a battery saver) needn't cost resolution.
    if(limited&&mean>limited*.9)return
    limited=0
    if(misses<.01){bad=initial=0;return}
    if(++bad<2)return
    // Prefer full detail at a clean divisor. Don't probe 120 again mid-game.
    if(rate===120){locked=true;bad=0;return}
    if(ratio>lowest){
      initial ||= mean
      pending=Math.max(lowest,ratio*.84)
    }else if(mean>=initial*.92&&misses>.9){
      limited=mean;pending=full;bad=initial=0
    }
    apply(still)
  }
  return {
    get at(){return ratio},
    get target(){return locked?60:hz},
    due,frame,
    skip(still=true){reset();apply(still)},
  }
}
