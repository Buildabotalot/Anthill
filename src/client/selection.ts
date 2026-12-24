// Unwrapped position lets a row of choices pass smoothly through the first and last entries.
export class Selection {
  private from=0
  private to=0
  private speed=0
  private start=0
  private seconds=0
  private count:number
  constructor(count:number){this.count=count}
  get index(){return (this.to%this.count+this.count)%this.count}
  reset(index:number){
    this.from=this.to=index
    this.seconds=this.speed=0
  }
  // Cubic Hermite interpolation carries the current velocity through another press.
  // A reversal brakes briefly, without waiting for the first move to finish.
  sample(now:number){
    if(!this.seconds||now>=this.start+this.seconds)return {at:this.to,speed:0}
    const t=Math.max(0,(now-this.start)/this.seconds),r=1-t,d=this.to-this.from
    return {
      at:this.from+d*t*t*(3-2*t)+this.speed*this.seconds*t*r*r,
      speed:6*d*t*r/this.seconds+this.speed*r*(1-3*t)
    }
  }
  choose(index:number,now:number,seconds:number){
    let step=index-this.index
    if(Math.abs(step)>this.count/2)step-=this.count*Math.sign(step)
    if(!step)return
    const current=this.sample(now)
    this.to+=step
    this.from=current.at
    this.start=now
    this.seconds=seconds/Math.sqrt(Math.max(1,Math.abs(this.to-this.from)))
    this.speed=current.speed
  }
}
