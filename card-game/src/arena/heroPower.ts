import type {Faction} from '../domain/factions.ts'
import type {Match} from './match.ts'
import {accepts} from './targets.ts'
import {presets} from '../animation/presets.ts'
import {grantArmor} from './recipe.ts'

export const powerCost=2
type Power={kind:'armor'|'damage'|'heal',name:string,amount:number,description:string}
const powers:Partial<Record<Faction,Power>>={
  legions:{kind:'armor',name:'Стальная защита',amount:2,description:'Получите 2 брони'},
  college:{kind:'damage',name:'Искра стихий',amount:1,description:'Нанесите 1 урон персонажу'},
  arcanum:{kind:'heal',name:'Резонанс света',amount:2,description:'Восстановите 2 здоровья персонажу'}
}
export const heroPower=(faction:Faction)=>powers[faction]

export function powerTargets(g:Match){
  const p=g.player
  if(!p||p.powerUsed||g.hand.mana<powerCost||g.locked||g.play.active||g.play.drag||g.motion.holding||g.enemyTurn)return []
  const power=heroPower(g.powerFaction)
  if(!power)return []
  if(power.kind==='armor')return [-1]
  const a=g.arena
  const own=[a.ownHero,...a.row(0)],enemy=[a.enemyHero,...a.row(1)]
  return (power.kind==='heal'?[...own,...enemy]:[...enemy,...own]).filter(id=>accepts(g,'character',id)&&(power.kind!=='heal'||a.availableHealing(id,power.amount)>0))
}

export function activatePower(g:Match,to:number){
  const p=g.player!
  const power=heroPower(g.powerFaction)!
  const a=g.arena
  const {name,amount,kind}=power
  if(kind==='armor')grantArmor(g,name,true,amount)
  if(kind==='heal'){
    const restored=a.heal(to,amount)
    const target=to===a.ownHero?'наш герой':to===a.enemyHero?'герой соперника':a.card(to)?.name??'Существо'
    g.history.step(name+' · '+target+' +'+restored+' ОЗ')
    if(restored)g.powerHeal={hero:to,contact:a.ownHero,amount:restored}
  }
  if(kind==='damage'){
    const friendlySpell=to===a.ownHero||a.friendly(to)
    const hit=a.pulse(to,{kind:'bolt',friendlySpell,chain:0,index:0,neighbors:[],damage:amount,
      origin:g.field.points[a.ownHero],storm:{source:a.ownHero,power:1,spell:'spark',count:1}},
      {...presets.medium,dash:270})
    if(!hit)return false
  }
  p.powerUsed=true
  g.hand.setMana(g.hand.mana-powerCost)
  return true
}
