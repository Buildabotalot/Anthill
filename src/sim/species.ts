// Species names, colours and distinct seat assignments for local and online games.
export const species={
  fire:{name:'Fire ant',color:'#f4533e',description:'A compact, bristly ant with a raised stinger.'},
  bullet:{name:'Bullet ant',color:'#bd81ff',description:'Heavy legs, dark armor and a long stinger.'},
  blue:{name:'Steel blue ant',color:'#429fff',description:'A sleek runner with a narrow waist and a metallic sheen.'},
  honeypot:{name:'Honeypot ant',color:'#ffcb37',description:'Short legs carry a round, translucent amber abdomen.'},
  weaver:{name:'Weaver ant',color:'#8fd64a',description:'Long legs and antennae frame a pale green abdomen.'},
  silver:{name:'Silver ant',color:'#e6ebee',description:'A bright coat of fine silver hairs above long legs.'}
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
