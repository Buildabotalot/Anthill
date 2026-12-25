// JS engines differ in the last bits of trig results. Use Rapier's float precision
// before those bits can change a footing comparison or accumulate in a rotation.
export const sin=(a:number)=>Math.fround(Math.sin(a))
export const cos=(a:number)=>Math.fround(Math.cos(a))
export const atan2=(y:number,x:number)=>Math.fround(Math.atan2(y,x))
