// Read the six hills and construct the paths available at each player count.
import map from '../../docs/map.json' with { type:'json' }
export const hills: Record<string,typeof map.hills.g> = map.hills
export const spots: Record<string,typeof map.spots.g1> = map.spots
export const ids = Object.keys(spots)
export const links = map.links
export const base:Record<string,string[]> = Object.fromEntries(ids.map(id=>[id,[]]))
export const around:Record<string,string[]> = Object.fromEntries(Object.keys(hills).map(h=>[h,ids.filter(id=>spots[id].hill===h)]))
for(const [a,b] of links){base[a].push(b);base[b].push(a)}
export const corners=['g','p','s','w']
// In three-player matches the two direct corner crossings are flooded.
export const crossings=links.filter(([a,b])=>{
  const h=spots[a].hill,j=spots[b].hill
  return h!==j&&hills[h].home&&hills[j].home
})
export const feet=ids.filter(id=>spots[id].level==='foot')
export const crowns=ids.filter(id=>spots[id].level==='crown')
export const fullRounds=8, quickRounds=5, cap=12
export const spotName=(id:string)=>hills[spots[id].hill].name+' '+spots[id].level
