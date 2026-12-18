import {areaHit} from './area.ts'
import {automaticHit} from '../domain/effects/runtime.ts'
import type {CardSpell} from '../domain/cards.ts'
import {plan} from '../domain/effects/plan.ts'
import type {Recipe} from '../domain/effects/model.ts'
import type {Match} from './match.ts'
import {presets} from '../animation/presets.ts'

export function grantArmor(g:Pick<Match,'arena'|'states'|'history'>,name:string,ally:boolean,amount:number){
  const hero=ally?g.arena.ownHero:g.arena.enemyHero
  g.states.grant(hero,{armor:(g.states.get(hero).armor??0)+amount})
  g.history.armor(name,ally,amount)
}

export function damaged(g:Match,id:number){
  const {arena,states}=g
  const card=arena.card(id)
  if(!card?.recipe||states.get(id).silenced)return
  const ally=arena.friendly(id)
  for(const cmd of plan(card.recipe,'selfDamaged',{enemyUnits:arena.row(ally?1:0).length})){
    if(cmd.action!=='armor')continue
    grantArmor(g,card.name,ally,cmd.amount)
  }
}

export function spellCommand(g:Match,recipe:Recipe,to:number){
  return plan(recipe,'play',{chosenFrozen:!!g.states.get(to).freeze,enemyUnits:g.arena.row(1).length})[0]
}

export function launchRecipe(g:Match,recipe:Recipe,to:number,spell:CardSpell,name:string,cost:number){
  const cmd=spellCommand(g,recipe,to)
  const {arena}=g
  if(cmd.action==='health'){
    g.states.grant(to,{growth:(g.states.get(to).growth??0)+cmd.amount})
    g.cries.gain={to,kind:'heal',amount:cmd.amount,age:0}
    return true
  }
  if(cmd.action==='draw')return true
  if(cmd.action==='damage'&&automaticHit(cmd))return areaHit(g,arena.ownHero,cmd,g.spellPower)
  if(cmd.action==='freeze'){
    if(!g.states.canFreeze(to))return false
    g.cries.freezeFrom(arena.ownHero,to,{name,cost})
    return true
  }
  if(cmd.action!=='damage')return false
  const source=arena.ownHero
  if(arena.friendly(to)||to===source){
    return !!arena.pulse(to,{kind:'bolt',friendlySpell:true,chain:0,index:0,neighbors:[],
      origin:g.field.points[source],damage:cmd.amount+g.spellPower,
      storm:{source,power:1,spell:'spark',count:1}},{...presets.medium,dash:160})
  }
  return g.spells.start(spell,to,g.spellPower,cmd.amount)
}
