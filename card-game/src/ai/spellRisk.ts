import type {Match} from '../arena/match.ts'
import {candidate} from '../arena/targets.ts'
import {powerCost} from '../arena/heroPower.ts'
import {matches,type Candidate} from '../domain/effects/filters.ts'
import type {Filter,Step} from '../domain/effects/model.ts'
import {attackReply,disruption} from './disruption.ts'
import {detonation,spellPairs} from './spellPairs.ts'
import {pairedRisk} from './replyOdds.ts'
import {incoming} from './defense.ts'
import {chance,opponents} from './opponent.ts'

type Sweep={damage?:number,filter?:Filter,both?:boolean,self?:number}
type Threat={face?:number,sweep?:Sweep}

// Supported public effects only. No guessed targets or random outcomes.
export function threat(s:Step,hero:Candidate,bonus:number):Threat{
  if('if' in s){
    if(s.if!=='matches'||s.target!=='chosenCharacter'||s.filter&&!matches(s.filter,hero))return {}
    const branch=matches(s.test,hero)?s.then:s.else
    return branch.length?threat(branch[0],hero,bonus):{}
  }
  switch(s.action){
    case 'splash':return {face:s.amount+bonus}
    case 'damage':{
      const damage=s.amount+bonus
      const face=(s.target==='chosenCharacter'||s.target==='allEnemies')&&(!s.filter||matches(s.filter,hero))?damage:0
      const area=s.target==='allEnemies'||s.target==='allOthers'||s.target==='enemyUnits'
      return {face,sweep:area?{damage,filter:s.filter,both:s.target==='allOthers'}:undefined}
    }
    case 'destroy':return s.target==='allOthers'?{sweep:{filter:s.filter,both:true}}:{}
    case 'wipeSelf':return {sweep:{both:true,self:s.amount}}
    case 'waveSelf':return {sweep:{damage:s.amount+bonus,both:true,self:s.amount+bonus}}
    case 'armorVolley':return {sweep:{damage:s.amount+bonus,both:true}}
    case 'damageSpawn':return {sweep:{damage:s.amount+bonus}}
    case 'sequence':{
      const hit=s.steps.find(x=>!x.when&&(x.op==='damage'||x.op==='area'))
      if(!hit||typeof hit.amount!=='number')return {}
      const damage=hit.amount+bonus
      if(hit.op==='area'||hit.scope==='enemies')return {sweep:{damage,both:hit.op==='area'}}
      if((!hit.scope||hit.scope==='target')&&s.target==='chosenCharacter'&&(!s.filter||matches(s.filter,hero)))return {face:damage}
    }
  }
  return {}
}

function losses(g:Match,s:Sweep,side:0|1){
  const a=g.arena
  let value=0,count=0
  for(const id of a.row(side)){
    const state=a.effective(id)
    if(s.filter&&!matches(s.filter,{...candidate(g,id),ally:side===1}))continue
    if(s.damage!==undefined&&(state.divine||a.shown[id]+(state.armor??0)>s.damage))continue
    count++
    const worth=a.power(id,'afterTurn')*1.45+a.shown[id]*.78
    value+=worth*(state.rebirth||state.rattle ? .5 : 1)
  }
  return {count,value}
}

export function replies(position:Match){
  const rival=position.duel!.rival,mana=Math.min(10,rival.maximum+1)
  const profiles=opponents(position).map(({weight,spells})=>({
    weight,spells:spells.filter(c=>c.cost<=mana)
  })).filter(p=>p.spells.length)
  return {mana,profiles}
}

export function strongest(costs:number[],foe:NonNullable<Match['duel']>['rival']){
  costs.sort((a,b)=>b-a)
  let previous=0,total=0
  for(const [i,cost] of costs.entries()){
    const probability=chance(i+1,foe.hand.cards.length,foe.remaining)
    total+=cost*(probability-previous)
    previous=probability
  }
  return total
}

export function forecastRisk(position:Match,options=replies(position)){
  const {mana,profiles}=options
  // A long race makes it worth giving up more tempo to avoid defeat.
  // Keep this value fixed across siblings so hitting face cannot lower it.
  const rival=position.arena.enemyHero
  const defeat=Math.max(12,Math.min(30,position.arena.shown[rival]+(position.states.get(rival).armor??0)))
  const answers=profiles.map(({weight,spells})=>{
    let count=0
    const cards=[...new Set(spells)].flatMap(card=>{
      const step=card.recipe?.effects.find(e=>e.when==='play')?.steps[0]
      if(!step)return []
      const copies=spells.filter(c=>c===card).length,start=count
      count+=copies
      return [{card,step,cost:card.cost,copies,start,reply:attackReply(step)}]
    })
    return {weight,cards,count,pairs:spellPairs(cards,mana,position.duel!.rival.faction)}
  })
  return (g:Match,board:number)=>{
    if(!profiles.length)return 0
    const a=g.arena,foe=g.duel!.rival
    const hero={...candidate(g,a.ownHero),ally:false}
    const life=hero.hp+(g.states.get(a.ownHero).armor??0)
    const enemyLife=a.shown[a.enemyHero]+(g.states.get(a.enemyHero).armor??0)
    const bonus=a.row(1).reduce((n,id)=>n+(g.states.get(id).spellPower??0),0)
    const spread=a.row(0).length>=3
    let basic:number|undefined,risk=0
    const available=(cost:number)=>mana-cost>=powerCost?board:(basic??=incoming(g,0))
    const ctx={g,hero,bonus}
    const vulnerable=!g.states.protectedHeroes.has(a.ownHero)
    for(const {weight,cards,count,pairs} of answers){
      const costs=new Array<number>(count).fill(0)
      for(const {step,cost,copies,start,reply} of cards){
        const add=(loss:number)=>costs.fill(loss,start,start+copies)
        if(reply){
          const loss=disruption(g,reply,mana-cost,board,life,defeat)
          if(loss)add(loss)
          continue
        }
        const hit=threat(step,hero,bonus),sweep=hit.sweep
        const face=hit.face||('action' in step&&step.action==='sequence'&&hero.burning?detonation(step,ctx):0)
        if(face&&vulnerable&&board+face>=life&&available(cost)+face>=life){add(defeat);continue}
        if(!spread||!sweep||(sweep.self??0)>=enemyLife)continue
        const own=losses(g,sweep,0)
        if(own.count<3)continue
        const net=own.value-(sweep.both?losses(g,sweep,1).value:0)
        // Only discount the excess beyond two bodies. Avoid sacrificing a
        // whole board just to fall below the sweep threshold.
        if(net>0)add(Math.min(12,net*(own.count-2)/own.count))
      }
      const edges=vulnerable&&foe.hand.cards.length?pairs?.(ctx,life,board,available,costs,defeat):undefined
      risk+=weight*(edges?.length?pairedRisk(costs,edges,foe.hand.cards.length,foe.remaining,defeat):
        strongest(costs.filter(Boolean),foe))
    }
    return risk
  }
}
