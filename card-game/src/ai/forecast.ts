import type {Match} from '../arena/match.ts'
import type {Player} from '../domain/duel.ts'
import type {Card} from '../domain/cards.ts'

// No live pile, opponent list or RNG. Copies and burns make this an estimate.
// Each search branch consumes its own candidates, never its siblings'.
export const projectedDraws=new WeakSet<Player>()
const estimates=new WeakMap<Player,readonly Card[]>()
function unseen(g:Match){
  const p=g.duel!.active
  const counts=new Map<string,number>()
  const key=(c:Card)=>c.cardId??c.art
  function seen(c:Card){counts.set(key(c),(counts.get(key(c))??0)+1)}
  for(const item of p.hand.cards)seen(item.card)
  for(const entry of g.played)if(entry.owner===g.arena.ownHero)seen(entry.card)
  return p.roster.filter(c=>{
    const n=counts.get(key(c))??0
    if(!n)return true
    counts.set(key(c),n-1)
    return false
  })
}

export function forecast(source:Match,target:Player){
  const candidates=estimates.get(source.duel!.active)??unseen(source)
  estimates.set(target,candidates)
  return (matches:(card:Card)=>boolean)=>{
    const pool=estimates.get(target)!
    const i=pool.findIndex(matches)
    if(i<0)return
    projectedDraws.add(target)
    estimates.set(target,pool.filter((_,j)=>j!==i))
    return pool[i]
  }
}
