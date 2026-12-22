import {react} from './reinforcement.ts'
import {dealLoss,endWave} from './loss.ts'
import {matchesPlay} from '../domain/effects/playHistory.ts'
import {copyCards} from './cardCopy.ts'
import {applyGroup} from './groupStats.ts'
import {createUnits} from './creation.ts'
import type {Match} from './match.ts'
import type {Effect} from '../domain/effects/model.ts'
import type {Card,Creature} from '../domain/cards.ts'
import type {EventName} from '../domain/effects/events.ts'
import type {School} from '../domain/factions.ts'
import {grantArmor,grow} from './recipe.ts'

type Listener={source:number,slot:number,owner:number,name:string,effect:Effect}
type Signal=EventName|'selfDamaged'

// Hero and unit IDs stay stable when the board is reversed. Never store counters on card templates.
export class Reactions {
  private lasting:Listener[]=[]
  private uses=new Map<string,number>()
  private turnUses=new Map<string,number>()
  private frozen=new Set<number>()
  copyCounters(source:Reactions){
    this.lasting=source.lasting.slice()
    this.uses=new Map(source.uses)
    this.turnUses=new Map(source.turnUses)
    this.frozen=new Set(source.frozen)
  }
  reset(){
    this.lasting=[]
    this.uses.clear()
    this.newTurn()
  }
  newTurn(){
    this.turnUses.clear()
    this.frozen.clear()
  }
  placed(source:number,owner:number,card:Creature){
    card.recipe?.effects.forEach((effect,slot)=>{
      if(effect.duration==='match')this.lasting.push({source,owner,name:card.name,effect,slot})
    })
  }
  emit(g:Match,when:Signal,owner:number,subject?:number,school:School='none',played?:Card,magnitude=0){
    const {arena,states}=g
    if(arena.closed)return
    const ally=owner===arena.ownHero
    if(when==='cardPlayed'&&!played)return
    const first=!this.frozen.has(owner)
    if(when==='freezeEnemy')this.frozen.add(owner)
    const listeners=this.lasting.filter(x=>x.owner===owner&&x.effect.when===when)
    const row=when==='selfDamaged'&&subject!==undefined?[subject]:arena.row(ally?0:1)
    if((when==='shieldLost'||when==='hitHero'||when==='killUnit')&&(subject===undefined||!row.includes(subject)))return
    for(const source of row){
      if((when==='hitHero'||when==='killUnit')&&source!==subject)continue
      if(states.get(source).silenced||(when==='allyFull'||when==='cardPlayed')&&source===subject)continue
      const card=arena.card(source)
      card?.recipe?.effects.forEach((effect,slot)=>{
        if(effect.when===when&&!effect.duration)listeners.push({source,slot,name:card.name,effect,owner})
      })
    }
    const anchors=new Map<number,number>()
    for(const {effect,source,slot,name} of listeners){
      if(arena.closed)return
      if(effect.shieldOwner==='self'&&source!==subject||effect.shieldOwner==='other'&&source===subject)continue
      if(when==='turnEnd'&&!effect.duration&&!arena.shown[source])continue
      if(effect.school&&effect.school!==school||effect.first&&!first)continue
      if(effect.fallen&&(source===subject||played?.kind!=='creature'||played.tribe!==effect.fallen))continue
      if(effect.summoned&&(played?.kind!=='creature'||played.tribe!==effect.summoned))continue
      if(effect.played&&(!played||!matchesPlay(played,effect.played,g.factionFor(ally))))continue
      const key=source+'/'+slot
      const used=this.uses.get(key)??0,turn=this.turnUses.get(key)??0
      if(effect.limit&&used>=effect.limit||effect.perTurn&&turn>=effect.perTurn)continue
      if(effect.limit)this.uses.set(key,used+1)
      if(effect.perTurn)this.turnUses.set(key,turn+1)
      for(const step of effect.steps){
        if(arena.closed)return
        if(!('action' in step))continue
        switch(step.action){
          case 'reinforce':react(g,step.mode,ally);break
          case 'reflect':dealLoss(g,ally?arena.enemyHero:arena.ownHero,magnitude,name);break
          case 'enemyWave':endWave(g,ally,step.amount,name);break
          case 'rearm':
            if(played)g.secrets.arm({owner,card:played})
            break
          case 'retaliate':g.secrets.retaliate(owner,source,name,step.amount);break
          case 'draw':{
            const card=when==='spellCast'&&arena.card(source)
            if(card)g.onAbility?.({event:'draw',card,id:source,count:step.amount})
            g.drawCards(step,ally,name)
            break
          }
          case 'restoreShield':
            if(subject!==undefined&&!states.get(subject).divine){
              states.grant(subject,{divine:true})
              g.history.step(name+' · божественный щит восстановлен')
            }
            break
          case 'copyCards':copyCards(g,step,ally);break
          case 'groupStats':applyGroup(g,step,source);break
          case 'create':{
            const anchor=createUnits(g,step,ally,anchors.get(source)??source)
            if(anchor!==undefined)anchors.set(source,anchor)
            break
          }
          case 'armor':grantArmor(g,name,ally,step.amount);break
          case 'heal':
            if(typeof step.amount==='number')g.history.heal(ally,arena.healHero(owner,step.amount),name)
            break
          case 'attack':
            if(step.duration==='turn')states.boost(source,step.amount)
            else states.grant(source,{attackBonus:(states.get(source).attackBonus??0)+step.amount})
            g.cries.gain={to:source,amount:step.amount,kind:'buff',age:0}
            g.history.step(name+' · атака +'+step.amount)
            break
          case 'healSelf':{
            const amount=arena.heal(source,step.amount)
            g.history.step(name+' · восстановлено '+amount+' ОЗ')
            break
          }
          case 'healGrowth':
            if(subject!==undefined&&magnitude>0){
              const amount=step.amount*magnitude
              grow(g,subject,amount)
              g.history.step(name+' · здоровье +'+amount)
            }
            break
          case 'growth':
            grow(g,source,step.amount)
            g.history.step(name+' · здоровье +'+step.amount)
            break
          case 'mend':{
            let to=-1,missing=0
            for(const id of arena.row(ally?0:1)){
              const loss=arena.maxHealth(id)-arena.shown[id]
              if(loss>missing){missing=loss;to=id}
            }
            if(to<0)break
            const amount=arena.heal(to,step.amount)
            if(amount)g.history.step(name+' · лечение союзника +'+amount)
          }
        }
      }
    }
  }
}
