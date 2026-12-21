import {belongs} from './factionFilter.ts'
import type {Faction} from '../factions.ts'
import type {Card} from '../cards.ts'
import {priceText,validDelta} from './price.ts'

export const playFilters={
  secret:'Секрет',any:'Любая карта',creature:'Существо',spell:'Заклинание',weapon:'Оружие',
  own:'Карта своей фракции',foreign:'Карта другой фракции',neutral:'Нейтральная карта'
}
export type PlayFilter=keyof typeof playFilters
export type Previous={filter:PlayFilter,amount:number}
export type FirstPrice={filter:PlayFilter,delta:number}
export function validPlayFilter(f:unknown):f is PlayFilter{
  return typeof f==='string'&&Object.hasOwn(playFilters,f)
}
export function validFirstPrice(f:unknown){
  if(!f||typeof f!=='object'||Array.isArray(f))return false
  const p=f as FirstPrice
  return Object.keys(p).length===2&&validPlayFilter(p.filter)&&validDelta(p.delta)&&p.delta!==0
}
export function matchesPlay(card:Card,f:PlayFilter,home:Faction){
  if(f==='secret'){
    const step=card.recipe?.effects[0]?.steps[0]
    return card.kind==='spell'&&!!step&&'action' in step&&step.action==='secret'
  }
  if(f==='own'||f==='foreign'||f==='neutral')return belongs(card,f,home)
  return f==='any'||card.kind===f
}
export const playObject={secret:'секрета',any:'карты',creature:'существа',spell:'заклинания',weapon:'оружия',
  own:'карты своей фракции',foreign:'карты другой фракции',neutral:'нейтральной карты'}
export function previousText(rule:Previous,bonus:number){
  const target={secret:'секрет',any:'карту',creature:'существо',spell:'заклинание',weapon:'оружие',
    own:'карту своей фракции',foreign:'карту другой фракции',neutral:'нейтральную карту'}
  return '. Если в этот ход вы уже разыграли '+target[rule.filter]+', вместо этого нанесите '+(rule.amount+bonus)+' урона'
}
export function firstPriceText(p:FirstPrice){
  const first={secret:'Первый секрет',any:'Первая карта',creature:'Первое существо',spell:'Первое заклинание',weapon:'Первое оружие',
    own:'Первая карта своей фракции',foreign:'Первая карта другой фракции',neutral:'Первая нейтральная карта'}
  return first[p.filter]+' каждый ваш ход '+priceText(p.delta)+'.'
}
