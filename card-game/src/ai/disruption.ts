import type {Match} from '../arena/match.ts'
import {heroPower,powerCost} from '../arena/heroPower.ts'
import {recipients} from '../arena/groupStats.ts'
import {candidate} from '../arena/targets.ts'
import {matches} from '../domain/effects/filters.ts'
import type {Step} from '../domain/effects/model.ts'
import {afterBurn,projectedDamage,projected} from './defense.ts'

export function attackGain(step:Step){
  if(!('action' in step)||step.action!=='sequence')return 0
  const gain=step.steps.find(s=>(s.op==='attack'||s.op==='unitBuff')&&!s.when&&typeof s.amount==='number')
  return gain&&typeof gain.amount==='number'?gain.amount:0
}

// Compile only public recipes once per search. A targeted effect gets
// one recipient, even if several attackers would benefit.
export function attackReply(step:Step){
  if(!('action' in step))return
  if(step.action==='heroBoost'||step.action==='weaponBuff'){
    return (g:Match,mana:number)=>{
      const rival=g.duel!.rival
      if(step.action==='weaponBuff'&&!g.gear.slot(rival.seat)&&
        !(mana>=powerCost&&heroPower(rival.faction)?.kind==='equip'))return 0
      // Add to the same weapon/power strike, so a frozen hero cannot use
      // the bonus and a single taunt can absorb the entire hit.
      return projectedDamage(g,mana,undefined,step.amount)
    }
  }
  if(step.action==='groupStats'&&step.attack>0&&step.filter?.side==='ally'){
    return (g:Match,mana:number)=>{
      const ids=recipients(g,step,g.arena.enemyHero)
      return ids.length?projectedDamage(g,mana,(id,n)=>ids.includes(id)?n+step.attack:n):0
    }
  }
  if(step.action==='create'&&'token' in step&&step.beforeBuff){
    const amount=step.beforeBuff
    return (g:Match,mana:number)=>g.arena.row(1).length?projectedDamage(g,mana,(_,n)=>n+amount):0
  }
  if(step.action==='sequence'&&step.steps.some(s=>s.op==='damage'||s.op==='area'))return
  if(step.target!=='chosenUnit'&&step.target!=='chosenCharacter')return
  const amount=attackGain(step)
  if(!amount&&step.action!=='setAttack')return
  return (g:Match,mana:number)=>{
    const a=g.arena
    let best=0
    for(const id of a.row(1)){
      const state=g.states.get(id)
      if(state.freeze||state.ward)continue
      const power=a.power(id,'afterTurn'),hp=afterBurn(g,id)
      if(hp<=0)continue
      if('filter' in step&&step.filter&&!matches(step.filter,{...candidate(g,id),ally:true,power,hp}))continue
      const next=step.action==='setAttack'?(step.from==='hp'?hp:a.maxHealth(id)):power+amount
      if(next>power)best=Math.max(best,projectedDamage(g,mana,(unit,n)=>unit===id?next:n))
    }
    return best
  }
}

export function disruption(g:Match,reply:NonNullable<ReturnType<typeof attackReply>>,mana:number,board:number,life:number,defeat:number){
  const damage=reply(projected(g),mana)
  // Compare to the full alternative, including any power the spell displaces.
  if(damage<=board)return 0
  return damage>=life?defeat:Math.min(4,(damage-board)*.5)
}
