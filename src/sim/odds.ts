// Measured over 10,000 bot duels: lives to the power of 1.16, with the defender 1.33 times as strong.
const might=[0,1,2.23,3.58,4.99,6.47,7.99,9.56,11.16,12.8,14.45]
const strength=(lives:number)=>might[Math.min(lives,might.length-1)]
export const chance=(attack:number,defend:number)=>strength(attack)/(strength(attack)+1.33*strength(defend))
// The share of its lives a winner has left.
export const spared=(mine:number,theirs:number)=>Math.min(.56,.36+Math.max(0,mine/theirs-1)*.05)
