import type {PlayedCard} from '../domain/effects/cardCopy.ts'
import type {Card} from '../domain/cards.ts'
import {templates} from '../domain/effects/creation.ts'
import {dealLoss} from './loss.ts'
import {withdraw} from './handEffects.ts'
import {createUnits} from './creation.ts'
import {launchHits} from './area.ts'
import type {Match} from './match.ts'

export function secretStep(card:Card){
  const step=card.recipe?.effects[0]?.steps[0]
  return card.kind==='spell'&&step&&'action' in step&&step.action==='secret'?step:undefined
}
type Active={entry:PlayedCard,step:NonNullable<ReturnType<typeof secretStep>>}

// Hero IDs survive seat changes. Keep the original history entry until reveal.
export class Secrets {
  constructor(hasQuest:(owner:number)=>boolean=()=>false){this.hasQuest=hasQuest}
  private hasQuest:(owner:number)=>boolean
  private active:Active[]=[]
  private shots:{owner:number,source:number,name:string,amount:number}[]=[]
  clear(){this.active.length=this.shots.length=0}
  count(owner:number){return this.active.filter(s=>s.entry.owner===owner).length}
  cards(owner:number){return this.active.filter(s=>s.entry.owner===owner).map(s=>s.entry.card)}
  at(owner:number,index:number){return this.active.filter(s=>s.entry.owner===owner)[index]?.entry.card}
  reason(owner:number,card:Card){
    if(this.count(owner)+Number(this.hasQuest(owner))>=5)return 'У героя уже пять секретов'
    if(this.active.some(({entry})=>entry.owner===owner&&
      (entry.card.cardId??entry.card.name)===(card.cardId??card.name)))return 'Этот секрет уже активен'
  }
  dispel(g:Match,owner:number){
    const pool=this.active.filter(s=>s.entry.owner===owner)
    if(!pool.length)return
    const secret=pool[Math.floor(g.random()*pool.length)]
    this.active.splice(this.active.indexOf(secret),1)
    delete secret.entry.hidden
    g.history.step('Уничтожен секрет · '+secret.entry.card.name)
  }
  arm(entry:PlayedCard){
    const step=secretStep(entry.card)
    if(!step||this.reason(entry.owner,entry.card))return
    entry.hidden=true
    this.active.push({entry,step})
  }
  copyOwn(source:Secrets,owner:number){
    for(const {entry} of source.active)if(entry.owner===owner)this.arm({...entry})
  }
  fromDeck(g:Match){
    const card=g.player?.takeRandom(c=>!!secretStep(c)&&!this.reason(g.arena.ownHero,c),g.random)
    if(!card)return
    g.history.step('Разыгран секрет из колоды')
    g.plays.record(g,card)
  }
  private reveal(g:Match,s:Active){
    this.active.splice(this.active.indexOf(s),1)
    const {owner,card}=s.entry
    delete s.entry.hidden
    g.history.step('Раскрыт секрет · '+card.name)
    g.reactions.emit(g,'secretTriggered',owner,undefined,undefined,card)
  }
  trigger(g:Match,owner:number,hp:number){
    if(hp<=0)return
    const guard=this.active.find(s=>s.entry.owner===owner&&'threshold' in s.step&&hp<=s.step.threshold)
    if(!guard)return
    g.states.grant(owner,{damageGuard:true})
    this.reveal(g,guard)
    g.history.step('Герой защищён от урона до конца хода')
  }
  onPlay(g:Match,card:Card){
    for(const s of this.active.slice()){
      const {entry,step}=s
      if(entry.owner!==g.arena.enemyHero||!('mode' in step))continue
      if(step.mode==='copy')g.opposingHand.add({...card})
      else if(step.mode==='ambush'&&card.kind==='creature'&&g.arena.room(1)){
        createUnits(g,{action:'create',target:'free',amount:1,zone:'board',token:templates[step.template]},false)
      }else continue
      this.reveal(g,s)
    }
  }
  private defendHero(g:Match,from:number,to:number){
    const a=g.arena
    if(a.hero(from))return to
    for(const s of this.active.slice()){
      const {entry,step}=s
      if(entry.owner!==to||!('mode' in step))continue
      if(step.mode==='repel'){
        withdraw(g,from,step.delta,[a.row(0),a.row(1)])
        this.reveal(g,s)
        return
      }
      if(step.mode==='snare'){
        const rows=[a.row(0),a.row(1)]
        dealLoss(g,from,step.damage,entry.card.name)
        this.reveal(g,s)
        if(!a.shown[from]){
          g.cries.death={ids:[from],rows,age:0}
          return
        }
      }
      if(step.mode==='interpose'&&a.room(1)>0){
        const id=createUnits(g,{action:'create',target:'free',zone:'board',amount:1,token:templates[step.template]},false)
        if(id===undefined)continue
        this.reveal(g,s)
        // Start on the protected hero until the formation has placed the new target.
        g.field.points[id]={...g.field.points[to]}
        return id
      }
    }
    return to
  }
  intercept(g:Match,from:number,to:number){
    const a=g.arena
    if(a.hero(to))return this.defendHero(g,from,to)
    for(const s of this.active){
      const {entry,step}=s
      if(entry.owner!==a.enemyHero||!('mode' in step))continue
      if(step.mode==='return'){
        withdraw(g,to,step.delta,[a.row(0),a.row(1)])
        this.reveal(g,s)
        return
      }
      if(step.mode==='redirect'){
        const targets=a.row(0).filter(id=>id!==from)
        if(!targets.length)continue
        const id=targets[Math.floor(g.random()*targets.length)]
        this.reveal(g,s)
        return id
      }
    }
    return to
  }
  retaliate(owner:number,source:number,name:string,amount:number){
    this.shots.push({owner,source,name,amount})
  }
  get pending(){return !!this.shots.length}
  // Use the regular damage and death pipeline once the triggering action has settled.
  next(g:Match){
    const a=g.arena
    if(a.closed){this.shots.length=0;return}
    const shot=this.shots.shift()
    if(!shot)return
    const {owner,source,name,amount}=shot
    const rows=[a.row(0),a.row(1)],own=owner===a.ownHero
    const pool=[...rows[own?1:0],own?a.enemyHero:a.ownHero]
    const to=pool[Math.floor(g.random()*pool.length)]
    if(launchHits(g,source,[to],amount))return {name,cost:0,rows}
  }
}
