import {freezeGroup} from './frostGroup.ts'
import {candidate} from './targets.ts'
import {areaHit,launchHits} from './area.ts'
import {automaticHit} from '../domain/effects/runtime.ts'
import type {CardSpell} from '../domain/cards.ts'
import {plan} from '../domain/effects/plan.ts'
import type {Recipe} from '../domain/effects/model.ts'
import type {Match} from './match.ts'
import {presets} from '../animation/presets.ts'

export function grantArmor(g:Pick<Match,'arena'|'states'|'history'|'guards'>,name:string,ally:boolean,amount:number){
  const hero=ally?g.arena.ownHero:g.arena.enemyHero
  g.states.grant(hero,{armor:(g.states.get(hero).armor??0)+amount})
  g.history.armor(name,ally,amount)
  g.guards.add(hero,amount)
}

export function spellCommand(g:Match,recipe:Recipe,to:number){
  const chosen=to>=0?candidate(g,to):undefined
  return plan(recipe,'play',{played:filter=>g.plays.has(g,filter),chosen,chosenFrozen:chosen?.frozen,enemyUnits:g.arena.row(1).length})[0]
}

export function launchRecipe(g:Match,recipe:Recipe,to:number,spell:CardSpell,name:string,cost:number){
  const cmd=spellCommand(g,recipe,to)
  const {arena}=g
  if(cmd.action==='splash'){
    const row=arena.row(1),index=row.indexOf(to)
    const neighbors=index<0?[]:row.filter((_,i)=>Math.abs(i-index)===1)
    const bonus=g.spellPower
    return launchHits(g,arena.ownHero,[to,...neighbors],id=>(id===to?cmd.amount:cmd.adjacent)+bonus,cmd.fx)
  }
  if(cmd.action==='freezeGroup')return freezeGroup(g,cmd,g.spellPower)
  if(cmd.action==='damage'&&automaticHit(cmd))return areaHit(g,arena.ownHero,cmd,g.spellPower)
  if(cmd.action==='freeze'){
    if(!g.states.canFreeze(to))return false
    g.cries.freezeFrom(arena.ownHero,to,{name,cost},cmd.fx)
    return true
  }
  if(cmd.action!=='damage')return false
  return directedDamage(g,to,spell,cmd.amount,cmd.fx)
}

export function grow(g:Match,to:number,amount:number){
  g.states.grant(to,{growth:(g.states.get(to).growth??0)+amount})
  g.cries.gain={to,kind:'heal',amount,age:0}
}

export function directedDamage(g:Match,to:number,spell:CardSpell,amount:number,fx?:import('../domain/actionFx.ts').ActionFx){
  const {arena}=g
  const source=arena.ownHero
  if(fx)return launchHits(g,source,[to],amount+g.spellPower,fx)
  if(arena.friendly(to)||to===source){
    return !!arena.pulse(to,{kind:'bolt',friendlySpell:true,chain:0,index:0,neighbors:[],
      origin:g.field.points[source],damage:amount+g.spellPower,
      storm:{source,power:1,spell:'spark',count:1}},{...presets.medium,dash:160})
  }
  return g.spells.start(spell,to,g.spellPower,amount)
}
