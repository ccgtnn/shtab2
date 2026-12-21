import type {Match} from '../arena/match.ts'
import type {Card} from '../domain/cards.ts'
import {playDecks} from '../release/duelDecks.ts'

// The reference lists come from the public catalog, never either player's roster.
const catalogs=new WeakMap<readonly Card[],ReturnType<typeof playDecks>>()
const signatures=new WeakMap<Card,string>()
function signature(card:Card){
  let key=signatures.get(card)
  if(!key){
    key=JSON.stringify([card.cost,card.school,card.recipe?.effects])
    signatures.set(card,key)
  }
  return key
}

export function opponents(g:Match,seen:readonly Card[]=[]){
  const rival=g.duel!.rival
  let decks=catalogs.get(g.library)
  if(!decks){
    decks=playDecks(g.library)
    catalogs.set(g.library,decks)
  }
  const paths=decks.filter(d=>d.faction===rival.faction&&d.cards.length===30)
  const evidence=new Map<string,number>(),played=new Map<string,number>()
  for(const e of g.played){
    if(e.hidden||e.owner!==g.arena.enemyHero)continue
    const c=e.card
    if(c.faction===rival.faction&&c.archetype&&c.archetype!=='shared')
      evidence.set(c.archetype,(evidence.get(c.archetype)??0)+1)
    if(c.kind==='spell'){
      const key=signature(c)
      played.set(key,(played.get(key)??0)+1)
    }
  }
  for(const c of seen)if(c.kind==='spell'){
    const key=signature(c)
    played.set(key,(played.get(key)??0)+1)
  }
  // One prior vote per profile. Off-profile and generated cards need not
  // imply a different deck, so no profile is ruled out by the evidence.
  const weight=(id:string)=>1+(evidence.get(id)??0)
  const total=paths.reduce((sum,d)=>sum+weight(d.id),0)
  return paths.map(d=>{
    const used=new Map(played)
    const spells=d.cards.filter(c=>{
      if(c.kind!=='spell'||!c.recipe)return false
      const key=signature(c),n=used.get(key)??0
      if(!n)return true
      used.set(key,n-1)
      return false
    })
    return {path:d.id,weight:weight(d.id)/total,spells}
  })
}

// Hypergeometric estimate of at least one relevant copy in hand after draw.
export function chance(copies:number,hand:number,pile:number,seen=0){
  const n=hand+pile-seen,draws=Math.min(10,hand+Number(pile>0))-seen
  if(!copies||!draws)return 0
  let miss=1
  for(let i=0;i<Math.min(copies,n);i++)miss*=Math.max(0,n-draws-i)/(n-i)
  return 1-miss
}
