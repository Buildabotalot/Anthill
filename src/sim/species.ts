// Species names, colors, powers and distinct seat assignments for local and online games. The rules for each power are in world.ts.
export const species={
  fire:{name:'Fire ant',color:'#f4533e',power:'When an attack fails, two thirds run home instead of half',description:'A compact, bristly ant with a raised stinger.'},
  bullet:{name:'Bullet ant',color:'#bd81ff',power:'A bigger head start defending crowns',description:'Heavy legs, dark armor and a long stinger.'},
  blue:{name:'Steel blue ant',color:'#429fff',power:'Can attack two rivals a turn from round 5, or 6 with two players',description:'A sleek runner with a narrow waist and a metallic sheen.'},
  honeypot:{name:'Honeypot ant',color:'#ffcb37',power:'Its home hill stores 2 extra every turn',description:'Short legs carry a round, translucent amber abdomen.'},
  weaver:{name:'Weaver ant',color:'#8fd64a',power:'Builds a free wall every turn, or two with two players',description:'Long legs and antennae frame a pale green abdomen.'},
  silver:{name:'Silver ant',color:'#e6ebee',power:'The first wild spot it takes each turn adds an ant',description:'A bright coat of fine silver hairs above long legs.'}
} as const
export type Species=keyof typeof species
export const speciesKeys=Object.keys(species) as Species[]
export const defaults:Species[]=['fire','blue','honeypot','bullet']
export function isSpecies(id:unknown):id is Species{
  return typeof id==='string'&&Object.hasOwn(species,id)
}
export function roster(count:number,choices:(Species|undefined)[]=[]){
  const used=new Set(choices.filter(isSpecies))
  return Array.from({length:count},(_,i)=>{
    const key=choices[i]??[...defaults,...speciesKeys].find(k=>!used.has(k))!
    used.add(key)
    return key
  })
}
