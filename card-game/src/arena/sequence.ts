import {withdraw} from './handEffects.ts'
import {applyBurn,changeBurn} from './burning.ts'
import type {Match} from './match.ts'
import type {CardSpell} from '../domain/cards.ts'
import {enabled,evaluate,usesTarget,type Sequence,type Values} from '../domain/effects/sequence.ts'
import {directedDamage,grantArmor,grow} from './recipe.ts'
import {areaHit,launchHits} from './area.ts'

function snapshot(g:Match,to:number,previous:number):Values{
  const {arena,states}=g
  const hp=arena.shown[to]??0,max=hp?arena.maxHealth(to):0
  return {burn:states.get(to).burn??0,hp,max,previous,missing:max-hp,base:hp?arena.baseHP[to]:0,
    attack:hp&&!arena.hero(to)?arena.power(to):0,frozen:!!states.get(to).freeze,
    armor:states.get(arena.ownHero).armor??0,enemies:arena.row(1).length,allies:arena.row(0).length}
}

function restore(g:Match,to:number,n:number){
  const amount=g.arena.heal(to,n)
  if(amount)g.cries.gain={to,kind:'heal',amount,age:0}
  return amount
}

// Only the current cast owns this cursor. Resume on the battle clock after a volley.
export function sequenceRun(g:Match,sequence:Sequence,to:number,spell:CardSpell,name:string,rows:number[][]){
  let index=0,previous=0
  let pending:{id:number,hp:number}[]=[]
  return function resume(){
    const {arena,history}=g
    if(pending.length){
      previous=pending.reduce((sum,{id,hp})=>sum+Math.max(0,hp-arena.shown[id]),0)
      pending=[]
    }
    while(index<sequence.steps.length&&!arena.closed){
      const {op,scope,when,amount}=sequence.steps[index++]
      const v=snapshot(g,to,previous)
      previous=0
      if(!enabled(when,v)||usesTarget(op)&&scope!=='enemies'&&!v.hp)continue
      const n=evaluate(amount,v)
      if(op==='returnHand'){
        previous=withdraw(g,to,n,rows)
        continue
      }
      if(!n)continue
      const recipients=()=>{
        if(scope==='enemies')return arena.row(1)
        if(scope!=='neighbors')return [to]
        const row=arena.row(arena.friendly(to)?0:1)
        const i=row.indexOf(to)
        return i<0?[]:row.filter((_,j)=>Math.abs(i-j)===1)
      }
      switch(op){
        case 'burn':case 'extinguish':
          if(op==='burn')previous=applyBurn(g,recipients(),n)
          else for(const id of recipients())previous+=changeBurn(g.states,id,-n)
          history.step(name+' · горение '+(op==='burn'?'+':'−')+previous)
          break
        case 'spend':
          previous=Math.min(v.armor,n)
          g.states.grant(arena.ownHero,{armor:v.armor-previous})
          history.step(name+' · потрачено брони '+previous)
          break
        case 'armor':
          grantArmor(g,name,true,n)
          previous=n
          break
        case 'setPower':
          g.states.setPower(to,n,arena.basePower(to))
          previous=n
          history.step(name+' · атака цели '+arena.power(to))
          break
        case 'unitBuff':
          if(arena.hero(to))break
          g.states.modify([to],{action:'groupStats',target:'allUnits',attack:n,health:n,duration:'board'},arena.ownHero)
          previous=n
          history.step(name+' · +'+n+'/+'+n)
          break
        case 'attack':
          g.states.modify([to],{action:'groupStats',target:'allUnits',attack:n,health:0,duration:'board'},arena.ownHero)
          previous=n
          history.step(name+' · атака цели +'+n)
          break
        case 'shield':
          if(!g.states.get(to).divine){
            g.states.grant(to,{divine:true})
            previous=1
            history.step(name+' · божественный щит')
          }
          break
        case 'health':
          grow(g,to,n)
          previous=n
          history.step(name+' · здоровье цели +'+n)
          break
        case 'restore':case 'heal':case 'allies':{
          const ids=op==='allies'?arena.row(0):[op==='heal'?to:arena.ownHero]
          for(const id of ids)previous+=restore(g,id,n)
          history.step(name+' · восстановлено '+previous+' ОЗ')
          break
        }
        case 'draw':{
          const size=g.hand.cards.length
          g.drawCards({action:'draw',target:'deck',amount:n},true,name)
          previous=g.hand.cards.length-size
          break
        }
        case 'damage':case 'area':{
          const ids=op==='area'?[...arena.row(0),...arena.row(1)]:recipients()
          if(!ids.length)break
          const before=ids.map(id=>({id,hp:arena.shown[id]}))
          const launched=op==='area'?areaHit(g,arena.ownHero,{action:'damage',target:'allOthers',amount:n},g.spellPower):
            scope&&scope!=='target'?launchHits(g,arena.ownHero,ids,n+g.spellPower):directedDamage(g,to,spell,n)
          if(launched){pending=before;return true}
          break
        }
      }
    }
    return false
  }
}
