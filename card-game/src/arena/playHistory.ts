import {matchesPlay,type PlayFilter} from '../domain/effects/playHistory.ts'
import type {PlayedCard} from '../domain/effects/cardCopy.ts'
import type {Card} from '../domain/cards.ts'
import type {Match} from './match.ts'

// One log for the whole match. A cursor keeps turn checks local to the active turn.
export class PlayHistory {
  onPublicPlay?:(entry:PlayedCard,target?:number)=>void
  readonly entries:PlayedCard[]=[]
  private start=0
  copyVisible(source:PlayHistory,owner:number){
    source.entries.forEach((e,i)=>{
      if(i===source.start)this.nextTurn()
      if(!e.hidden||e.owner===owner)this.entries.push({...e})
    })
    if(source.start===source.entries.length)this.nextTurn()
  }
  reset(){this.entries.length=0;this.start=0}
  nextTurn(){this.start=this.entries.length}
  has(g:Match,filter:PlayFilter,home=g.factionFor(true)){
    for(let i=this.entries.length-1;i>=this.start;i--){
      const entry=this.entries[i]
      if(entry.owner===g.arena.ownHero&&matchesPlay(entry.card,filter,home))return true
    }
    return false
  }
  record(g:Match,card:Card,unit?:number,target?:number){
    const owner=g.arena.ownHero
    const entry:PlayedCard=unit===undefined?{owner,card}:{owner,card,unit}
    this.entries.push(entry)
    g.secrets.arm(entry)
    if(!entry.hidden)this.onPublicPlay?.(entry,target)
    g.decisions.after(()=>{
      if(card.kind==='spell')g.reactions.emit(g,'spellCast',owner,undefined,card.school)
      g.reactions.emit(g,'cardPlayed',owner,unit,undefined,card)
    })
  }
  adjustment(g:Match,card:Card){
    if(g.enemyTurn)return 0
    let delta=0
    for(const id of g.arena.row(0)){
      const recipe=g.arena.card(id)?.recipe
      const rule=recipe?.version===3&&recipe.firstPrice
      if(!rule||g.states.get(id).silenced)continue
      const home=g.factionFor(true)
      if(matchesPlay(card,rule.filter,home)&&!this.has(g,rule.filter,home))delta+=rule.delta
    }
    return delta
  }
}
