import {heroPower} from '../arena/heroPower.ts'
import type {Match} from '../arena/match.ts'
import type {Action} from './simulator.ts'

// Same units as the board evaluation. An extra crystal buys fewer future
// turns of acceleration near the cap. Floating mana never increases maximum.
export function resources(g:Match,hero:number,maximum:number){
  const quest=g.quests.get(hero)
  const ramp=maximum*(3.3-.15*maximum)
  return ramp+(quest?1.8+2*quest.progress/quest.rule.amount:0)
}

// Keep value earned along a line when the quest leaves play. Selection is
// worth something only if a choice was actually available and a card arrived.
export function carry(before:Match,after:Match,move:Action){
  const hero=before.arena.ownHero
  let value=before.quests.get(hero)&&!after.quests.get(hero)?3.8:0
  if(move.kind!=='cast'||after.hand.cards.length<before.hand.cards.length)return value
  const card=before.hand.cards.find(x=>x.id===move.id)?.card
  const entry=after.played.at(-1)
  if(!card||entry?.card!==card||entry.owner!==hero)return value
  const received=after.hand.cards.length-before.hand.cards.length+1
  for(const effect of card.recipe?.effects??[]){
    if(effect.when!=='play')continue
    for(const s of effect.steps){
      if(!('action' in s))continue
      // Hand size already scores extra cards. Give a small edge to a blind exchange.
      // Cap the estimate because a projected card's real cost is unknown.
      if(s.action==='copyCards'&&s.side==='enemy'&&s.from==='hand')value+=.1
      if(s.action==='copyCards'||(s.action==='draw'&&s.target==='search')){
        const discount=Math.max(0,-(s.delta??0))
        if(discount)for(const {card:c} of after.hand.cards.slice(-received)){
          value+=.25*Math.min(3,discount,Math.max(0,c.cost-after.hand.cost(c)))
        }
      }
      if(s.action!=='pickTop')continue
      const choices=Math.min(s.amount,before.duel!.active.remaining)
      if(choices>1)value+=.25*(choices-1)
    }
  }
  return value
}

// Only replace a pass. Reserve a hand slot for next turn and avoid early fatigue.
export function spareDraw(before:Match,after:Match){
  const d=before.duel!,a=after.arena
  if(heroPower(d.active.faction)?.kind!=='lifeDraw'||a.closed||d.active.remaining<3)return false
  if(after.hand.cards.length!==before.hand.cards.length+1||after.hand.cards.length>=10)return false
  const life=a.shown[a.ownHero]
  if(life<12)return false
  const weapon=after.gear.slot(d.rival.seat)
  let threat=weapon?.weapon.attack??0
  for(const id of a.row(1))threat+=a.power(id)*(a.effective(id).windfury?2:1)
  // Leave a margin for damage from hand, using only public information.
  return life>threat+4
}
