// Measured over about 18,000 bot duels across the default draw. How strong an army fights by its lives, with 5 lives as 1.
// The defender is 1.24 times as strong.
const might=[0,.107,.23,.44,.67,1,1.5,2.27,3.2,4.3,5.6]
const strength=(lives:number)=>might[Math.min(lives,might.length-1)]
export const chance=(attack:number,defend:number)=>strength(attack)/(strength(attack)+1.24*strength(defend))
// The share of its ants a winner keeps.
export const spared=(mine:number,theirs:number)=>Math.min(.52,.46+Math.max(0,mine/theirs-1)*.015)

// Short fights in the default bag. Rows are attackers (1–5 lives),
// columns are wild defenders (1–4). Sprint and Tug share one slot.
const wildWins=[
  [47,32,19,12],
  [63,46,35,23],
  [77,60,47,35],
  [85,72,58,46],
  [91,80,68,56],
]
export function wildChance(attack:number,defend:number){
  const pct=wildWins[attack-1]?.[defend-1]
  return pct===undefined?chance(attack,defend):pct/100
}
