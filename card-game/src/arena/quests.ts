import type {Match} from './match.ts'
import type {Creature} from '../domain/cards.ts'
import type {Ritual} from '../domain/effects/rituals.ts'
import {rewards} from '../release/bonuses.ts'

type Quest=Extract<Ritual,{action:'summonQuest'}>
export class Quests{
  private active=new Map<number,{rule:Quest,progress:number}>()
  clear(){this.active.clear()}
  copy(source:Quests){
    for(const [owner,state] of source.active)this.active.set(owner,{...state})
  }
  get(owner:number){return this.active.get(owner)}
  reason(g:Match,owner:number){
    if(this.get(owner))return 'Уже есть активный квест'
    if(g.secrets.count(owner)>=5)return 'Нет места для квеста'
  }
  start(g:Match,rule:Quest){this.active.set(g.arena.ownHero,{rule,progress:0})}
  placed(g:Match,owner:number,card:Creature){
    const state=this.get(owner)
    if(!state||state.rule.tribe!==card.tribe)return
    const {rule}=state
    g.history.step('Квест · '+(++state.progress)+'/'+rule.amount)
    if(state.progress<rule.amount)return
    this.active.delete(owner)
    const hand=owner===g.arena.ownHero?g.hand:g.opposingHand
    const reward=rewards[rule.reward]
    g.history.step(reward.name+(hand.add({...reward})?' · в руку':' · рука заполнена'))
  }
}
