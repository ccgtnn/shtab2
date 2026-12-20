import {parseProfile,releaseKey,type Profile} from './model.ts'
import type {Card} from '../domain/cards.ts'

export type Filter='all'|'owned'|'missing'|'new'
export function receive(profile:Profile,ids:readonly string[]):Profile{
  const cards={...profile.cards},unseen=[...profile.unseen]
  for(const id of ids){
    if(!releaseKey.test(id))throw Error('Карта вне первого выпуска')
    if(!cards[id])unseen.push(id)
    cards[id]=(cards[id]??0)+1
  }
  return parseProfile(JSON.stringify({...profile,cards,unseen}))
}
export function includesCard(p:Profile,id:string,filter:Filter){
  if(filter==='all')return true
  if(!releaseKey.test(id))return false
  if(filter==='new')return p.unseen.includes(id)
  return filter==='owned'?!!p.cards[id]:!p.cards[id]
}
export function summary(p:Profile,pool:readonly Card[],faction:string){
  const cards=pool.filter(c=>releaseKey.test(c.cardId??'')&&(!faction||c.faction===faction))
  return {owned:cards.filter(c=>p.cards[c.cardId!]).length,total:cards.length}
}
