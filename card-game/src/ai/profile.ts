import type {Card} from '../domain/cards.ts'
import type {Match} from '../arena/match.ts'
import {channels,roles,type Role,type Channel} from './roles.ts'

export const keys=Object.keys(channels) as Channel[]
type Roles=ReturnType<typeof roles>
function source(items:Roles[],i:number,key:Channel){
  const item=items[i]
  if(!item.needs.has(key))return -1
  return items.findIndex((other,j)=>j!==i&&other.gives.has(key)&&
    (key!=='spell'||item.schools.has('*')||item.schools.has(other.school??'none')))
}
export function examples(cards:readonly Card[]){
  const items=cards.map(roles)
  return keys.flatMap(key=>{
    const candidates=items.flatMap((_,i)=>{
      const j=source(items,i,key)
      return j<0?[]:[{key,from:cards[j],to:cards[i]}]
    })
    const example=candidates.find(e=>e.from.cardId!==e.to.cardId)??candidates[0]
    return example?[example]:[]
  })
}
export function links(cards:readonly Card[]){
  return examples(cards).map(e=>e.key)
}
export function profile(cards:readonly Card[]){
  const items=cards.map(roles)
  const share=(test:(item:Roles,i:number)=>boolean)=>items.filter(test).length/Math.max(1,items.length)
  const tag=(role:Role)=>share(r=>r.tags.has(role))
  const sources=Object.fromEntries(keys.map(k=>[k,share(r=>r.gives.has(k))])) as Record<Channel,number>
  const combos=keys.map(k=>share((_,i)=>source(items,i,k)>=0))
  const paired=Object.fromEntries(keys.map((k,i)=>['pair.'+k,combos[i]])) as Record<`pair.${Channel}`,number>
  return {pressure:tag('pressure'),control:tag('control'),late:tag('late'),draw:tag('draw'),
    removal:tag('removal'),area:tag('area'),finish:tag('finish'),
    combo:share((_,i)=>keys.some(k=>source(items,i,k)>=0)),...sources,...paired}
}
export type Profile=ReturnType<typeof profile>
export const profileKeys=Object.keys(profile([])) as (keyof Profile)[]

// Small positional preferences. The tactical search remains responsible for exact outcomes.
export function strategy(g:Match,p:Profile){
  const a=g.arena,enemy=a.enemyHero
  const pressure=p.pressure+p.finish-p.late
  const health=a.shown[enemy]+(g.states.get(enemy).armor??0)
  const threats=a.row(1).reduce((sum,id)=>sum+(a.effective(id).freeze?0:a.power(id)),0)
  const reserve=g.hand.cards.length*(p.combo+p.late-p.draw)
  const value=pressure*(30-health)*.15-p.control*threats*.16+reserve*.18
  return Math.max(-3,Math.min(3,value))
}

// Cards are immutable during a match. Include generated cards, never the opponent's hidden hand.
const cache=new WeakMap<Card,Roles>()
export function cardRoles(card:Card){
  let item=cache.get(card)
  if(!item){item=roles(card);cache.set(card,item)}
  return item
}
export function handLinks(g:Match){
  const items=g.hand.cards.map(({card})=>cardRoles(card))
  return keys.map(k=>Number(items.some((_,i)=>source(items,i,k)>=0)))
}
