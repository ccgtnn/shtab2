import type {Card} from '../domain/cards.ts'
import type {Filter,Step} from '../domain/effects/model.ts'
import {gearRules} from '../domain/effects/equipment.ts'

export const channels={freeze:'Заморозка',burn:'Горение',armor:'Броня',heal:'Лечение',growth:'Рост здоровья',
  weapon:'Оружие',foreign:'Чужие карты',spell:'Заклинания',board:'Отряды'}
export type Channel=keyof typeof channels
export type Role='pressure'|'control'|'late'|'draw'|'area'|'removal'|'finish'
export function roles(card:Card){
  const gives=new Set<Channel>(),needs=new Set<Channel>(),tags=new Set<Role>()
  const schools=new Set<string>()
  const spell=(school?:string)=>{needs.add('spell');schools.add(school??'*')}
  const recipe=card.recipe
  if(card.cost>=6)tags.add('late')
  if(card.kind==='weapon'){gives.add('weapon');tags.add('pressure')}
  if(card.kind==='spell')gives.add('spell')
  if(card.kind==='creature'){
    gives.add('board')
    if(card.cost<=2&&card.attack>0||card.abilities?.charge)tags.add('pressure')
    if(card.abilities?.taunt||card.abilities?.rush)tags.add('control')
    if(card.abilities?.lifesteal)gives.add('heal')
  }
  function filter(f?:Filter){
    if(f?.frozen)needs.add('freeze')
    if(f?.burning)needs.add('burn')
  }
  function operation(op:string,face=false,area=false){
    if(op==='freeze'||op==='freezeGroup'){gives.add('freeze');tags.add('control')}
    if(op==='burn')gives.add('burn')
    if(op==='armor')gives.add('armor')
    if(op==='heal'||op==='restore'||op==='mend'||op==='allies')gives.add('heal')
    if(op==='growth'||op==='health'||op==='healGrowth')gives.add('growth')
    if(op==='draw'||op==='markDraw')tags.add('draw')
    if(op==='extinguish')needs.add('burn')
    if(op==='spend'||op==='armorVolley')needs.add('armor')
    if(op==='setAttack')needs.add('growth')
    if(['damage','area','armorVolley','destroy','control','returnHand','splash'].includes(op)){
      tags.add('control')
      if(op==='destroy'||op==='control'||op==='returnHand')tags.add('removal')
      if(area||op==='area'||op==='armorVolley'||op==='splash')tags.add('area')
      if(face&&(op==='damage'||op==='splash'))tags.add('finish')
    }
  }
  function visit(s:Step){
    if('filter' in s)filter(s.filter)
    if('if' in s){
      if(s.if==='matches')filter(s.test)
      else needs.add('freeze')
      s.then.forEach(visit)
      s.else.forEach(visit)
      return
    }
    operation(s.action,s.target==='chosenCharacter',s.target==='enemyUnits'||s.target==='allOthers')
    if(s.action==='sequence')for(const part of s.steps){
      operation(part.op,s.target==='chosenCharacter'&&(!part.scope||part.scope==='target'),part.scope==='enemies'||part.scope==='neighbors')
      if(part.when==='frozen')needs.add('freeze')
      if(part.when==='burning')needs.add('burn')
      if(typeof part.amount==='number')continue
      const source=part.amount.from
      if(source==='burn'||source==='armor')needs.add(source)
      if(source==='max'||source==='hp')needs.add('growth')
      if(source==='allies')needs.add('board')
    }
    if(s.action==='draw'&&s.target==='deck'&&s.frozenBonus||s.action==='freezeGroup'&&s.frozenDamage)needs.add('freeze')
    if(s.action==='damage'&&s.previous?.filter==='spell')spell()
    if(s.action==='schoolPrice'&&s.delta<0)spell(s.school)
    if(s.action==='create'&&s.zone==='board')gives.add('board')
    if(s.action==='groupStats'&&s.filter?.side==='ally')needs.add('board')
    if(s.action==='copyCards'||s.action==='chooseCard'&&s.mode==='copy'){
      const copy=s.action==='copyCards'?s:s.copy
      if(copy.side==='enemy'||copy.faction==='foreign')gives.add('foreign')
    }
  }
  for(const e of recipe?.effects??[]){
    filter(e.price?.test)
    filter(e.requires)
    if(e.when==='freezeEnemy')needs.add('freeze')
    if(e.when==='allyHealed'||e.when==='allyFull')needs.add('heal')
    if(e.when==='spellCast'||e.played==='spell')spell(e.school)
    if(e.played==='foreign')needs.add('foreign')
    if(e.when==='allyDeath')needs.add('board')
    e.steps.forEach(visit)
  }
  if(recipe?.version===3){
    if(recipe.firstPrice?.filter==='foreign')needs.add('foreign')
    if(recipe.firstPrice?.filter==='spell')spell()
    for(const aura of recipe.auras){
      if(aura.kind==='multiply')needs.add('burn')
      if(aura.kind==='neighbors')needs.add('board')
    }
  }
  for(const r of gearRules(recipe)){
    if(r.kind==='excess')gives.add('armor')
    if(['armed','rally','repair','scrap'].includes(r.kind))needs.add('weapon')
  }
  return {gives,needs,tags,school:card.school,schools}
}
