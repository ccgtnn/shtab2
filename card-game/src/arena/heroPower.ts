import {dealLoss} from './loss.ts'
import {boostHero} from './combined.ts'
import {templates,type Token} from '../domain/effects/creation.ts'
import {createUnits} from './creation.ts'
import type {Faction} from '../domain/factions.ts'
import type {Match} from './match.ts'
import {accepts} from './targets.ts'
import {presets} from '../animation/presets.ts'
import {grantArmor} from './recipe.ts'

export const powerCost=2
type Power={name:string,amount:number,description:string}&({kind:'armor'|'damage'|'heal'}|{kind:'shoot'|'boost'|'equip'|'lifeDraw',art:string}|{kind:'summon',token:Token,art:string})
const powers:Partial<Record<Faction,Power>>={
  flawless:{kind:'shoot',name:'Прицельный выстрел',amount:2,description:'Нанесите 2 урона вражескому герою',art:'vb2-flawless-22'},
  cult:{kind:'lifeDraw',name:'Запретное знание',amount:2,description:'Получите 2 урона и возьмите карту',art:'vb2-cult-22'},
  mirage:{kind:'equip',name:'Фазовый клинок',amount:1,description:'Экипируйте кинжал 1/2',art:'vb2-mirage-22'},
  growth:{kind:'boost',name:'Адаптация',amount:1,description:'Герой получает +1 к атаке до конца хода и 1 ед. брони',art:'vb2-growth-22'},
  sun:{kind:'summon',name:'Всеобщая мобилизация',amount:1,description:'Призовите солдата Империи 1/1',token:templates.soldier,art:'vb2-sun-22'},
  legions:{kind:'armor',name:'Стальная защита',amount:2,description:'Получите 2 брони'},
  college:{kind:'damage',name:'Искра стихий',amount:1,description:'Нанесите 1 урон персонажу'},
  arcanum:{kind:'heal',name:'Резонанс света',amount:2,description:'Восстановите 2 здоровья персонажу'}
}
export const heroPower=(faction:Faction)=>powers[faction]

export function powerTargets(g:Match){
  const p=g.duel?.active
  if(!p||p.powerUsed||g.hand.mana<powerCost||g.locked||g.play.active||g.play.drag||g.motion.holding||g.enemyTurn)return []
  const power=heroPower(p.faction)
  if(!power)return []
  if(power.kind==='summon')return g.arena.room(0)?[-1]:[]
  if(power.kind==='shoot'||power.kind==='lifeDraw'||power.kind==='equip'||power.kind==='armor'||power.kind==='boost')return [-1]
  const a=g.arena
  const own=[a.ownHero,...a.row(0)],enemy=[a.enemyHero,...a.row(1)]
  return (power.kind==='heal'?[...own,...enemy]:[...enemy,...own]).filter(id=>accepts(g,'character',id))
}

export function activatePower(g:Match,to:number){
  const p=g.duel!.active
  const power=heroPower(p.faction)!
  const a=g.arena
  const {name,amount,kind}=power
  if(kind==='summon'){
    if(!a.room(0))return false
    const id=createUnits(g,{action:'create',target:'free',zone:'board',token:power.token,amount})
    if(id===undefined)return false
    g.history.step(name)
  }
  if(kind==='lifeDraw'){
    dealLoss(g,a.ownHero,amount,name)
    if(!a.closed)g.drawCards({action:'draw',target:'deck',amount:1},true,name)
  }
  if(kind==='equip'){
    g.gear.wield(g,{cardId:'vb2-mirage-23',name:'Энергетический кинжал',attack:amount,durability:2})
    g.history.step(name+' · кинжал 1/2')
  }
  if(kind==='boost')boostHero(g,name,amount,amount)
  if(kind==='armor')grantArmor(g,name,true,amount)
  if(kind==='heal'){
    const restored=a.heal(to,amount,'power')
    const target=to===a.ownHero?'наш герой':to===a.enemyHero?'герой соперника':a.card(to)?.name??'Существо'
    g.history.step(name+' · '+target+' +'+restored+' ОЗ')
    if(restored)g.powerHeal={power:true,hero:to,contact:a.ownHero,amount:restored}
  }
  if(kind==='shoot')to=a.enemyHero
  if(kind==='damage'||kind==='shoot'){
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
