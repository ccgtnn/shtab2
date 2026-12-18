import type {Faction} from '../domain/factions.ts'
import type {Match} from './match.ts'
import {accepts} from './targets.ts'
import {grantArmor} from './recipe.ts'
import {launchHits} from './area.ts'

export const powers={
  arcanum:{kind:'heal',name:'Свет памяти',amount:2,cost:2},
  legions:{kind:'armor',name:'Стальной заслон',amount:2,cost:2},
  college:{kind:'damage',name:'Разряд стихий',amount:1,cost:2}
} as const
export type Home=keyof typeof powers
export type Power=typeof powers[Home]
export function powerFor(home:Faction):Power|undefined{
  return Object.hasOwn(powers,home)?powers[home as Home]:undefined
}
export function description(p:Power){
  const effect=p.kind==='armor'?'+'+p.amount+' брони':p.kind==='heal'?'Лечение на '+p.amount:'Урон '+p.amount
  return p.name+' · '+effect+' · '+p.cost+' маны'
}
export function powerTarget(g:Match,id:number){
  const p=g.power
  if(!p)return false
  if(p.kind==='armor')return id===-1
  return accepts(g,'character',id)&&(p.kind!=='heal'||g.arena.availableHealing(id,p.amount)>0)
}
export function powerBlock(g:Match){
  if(!g.power||g.arena.closed)return 'Сила недоступна'
  if(g.enemyTurn)return 'Ход соперника'
  if(g.powerUsed)return 'Уже использована в этом ходу'
  if(g.hand.mana<g.power.cost)return 'Недостаточно маны'
  if(g.locked||g.play.active||g.motion.holding||g.arena.paused)return 'Дождись завершения действия'
  const a=g.arena
  if(g.power.kind==='heal'&&![a.ownHero,a.enemyHero,...a.row(0),...a.row(1)].some(id=>powerTarget(g,id)))return 'Нет раненых целей'
  return ''
}
export function resolvePower(g:Match,p:Power,to:number){
  const {arena}=g
  const name='Сила героя · '+p.name+(p.kind==='damage'?'':' · −'+p.cost+' маны')
  if(p.kind==='damage'){
    if(!launchHits(g,arena.ownHero,[to],p.amount))return false
    return {rows:[arena.row(0),arena.row(1)],name,cost:p.cost}
  }
  if(p.kind==='armor')grantArmor(g,name,true,p.amount)
  else{
    const amount=arena.heal(to,p.amount)
    if(!amount)return false
    g.cries.gain={to,kind:'heal',amount,age:0}
    const target=arena.hero(to)?to===arena.ownHero?'свой герой':'чужой герой':arena.card(to)?.name??'существо'
    g.history.step(name+' · '+target+' +'+amount)
  }
  return true
}
