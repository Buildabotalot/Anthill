import assert from 'node:assert/strict'
import test from 'node:test'

test('two keyboards and two pads stay independent, including taps and camera-relative sticks',async()=>{
  const keyboard:Record<string,(event:unknown)=>void>={}
  Object.defineProperty(globalThis,'addEventListener',{configurable:true,value:(type:string,f:(e:unknown)=>void)=>{keyboard[type]=f}})
  const fake=(axes:number[],pressed:number[])=>({axes,buttons:Array.from({length:16},(_,i)=>({pressed:pressed.includes(i)}))})
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[
    fake([.16,-1,0],[0,1]),fake([0,0,0],[15,2])
  ]})
  const {inputs,aimCamera,walkInputs,beginDuel,walking}=await import('../src/client/input.ts')
  const key=(code:string)=>keyboard.keydown({code,target:{matches:()=>false},preventDefault(){}})
  key('KeyA');key('Space');keyboard.keyup({code:'Space'})
  key('ArrowDown')
  const seats=[1,2,3,4]
  assert.deepEqual(inputs(seats),{
    0:{x:-1,y:0,a:true},1:{x:0,y:1,a:false},2:{x:0,y:-1,a:true},3:{x:1,y:0,a:false}
  })
  aimCamera(Math.PI/2)
  const rotated=inputs(seats)
  assert.equal(rotated[0].a,false)
  assert.ok(Math.abs(rotated[0].y-1)<.001)
  const walk=walkInputs(seats,'2')
  assert.equal(walk[2].jump,true)
  assert.equal(walk[3].dash,true)
  key('Space');keyboard.keyup({code:'Space'})
  key('Enter')
  beginDuel(seats)
  const opening=inputs(seats)
  assert.ok(Object.values(opening).every(v=>!v.a))
  keyboard.keyup({code:'Enter'})
  key('Enter')
  assert.equal(inputs(seats)[1].a,true)
  // Alone on the keyboard, the arrows and WASD both walk. Forward is where the view points.
  for(const code of ['KeyA','ArrowDown','Enter'])keyboard.keyup({code})
  const {lookToward,toggleView}=await import('../src/client/follow.ts')
  toggleView();key('ArrowRight')
  assert.equal(walkInputs([1,0,3,0],'0')[0].x,1)
  aimCamera(0)
  assert.equal(inputs([1,0,3,0])[0].x,1)
  assert.equal(walkInputs([1,2,0,0],'0')[0].x,0)
  // The same arrow chooses a party size and walks the second player.
  walking.choosing=true
  assert.equal(walkInputs([1,2],'1')[1].x,0)
  assert.equal(walkInputs([4],'0')[0].x,0,'D-pad right changes the count without walking')
  assert.equal(walkInputs([3],'0')[0].y,-1,'The analog stick still walks')
  walking.choosing=false
  assert.equal(walkInputs([4],'0')[0].x,1)
  assert.equal(walkInputs([1,2],'1')[1].x,1)
  toggleView();lookToward(0,1)
  assert.ok(Math.abs(walkInputs([1,0,3,0],'0')[0].x+1)<1e-9)
})
