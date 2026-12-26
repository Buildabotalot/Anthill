// Measured over about 18,000 bot duels across the default draw. How strong an army fights by its lives, with 5 lives as 1.
// The defender is 1.24 times as strong.
const might=[0,.107,.23,.44,.67,1,1.5,2.27,3.2,4.3,5.6]
const strength=(lives:number)=>might[Math.min(lives,might.length-1)]
export const chance=(attack:number,defend:number)=>strength(attack)/(strength(attack)+1.24*strength(defend))
// The share of its ants a winner keeps.
export const spared=(mine:number,theirs:number)=>Math.min(.52,.46+Math.max(0,mine/theirs-1)*.015)
