import {originals} from '../release/library.ts'
import {editedCard} from '../domain/edits.ts'
import {Player} from '../domain/duel.ts'
import type {DrawStep} from '../domain/effects/model.ts'
import type {Match} from './match.ts'

// Trials use the remaining registered card objects, so every draw has matching art.
export function reserveFor(g:Match){
  const cards=g.deck.slice()
  for(const item of g.hand.cards){
    const i=cards.indexOf(item.card)
    if(i>=0)cards.splice(i,1)
  }
  return new Player(0,cards,g.random,()=>0,g.hand)
}

export function fatigue(g:Match,player:Player,id:number){
  const damage=g.states.damage(id,player.fatigue,g.arena.shown[id])
  g.states.absorb(id,damage)
  g.arena.hurtHero(id,damage.hp)
  return damage.hp
}

export function drawEffect(g:Match,player:Player,step:DrawStep,ally:boolean,name:string){
  const hero=ally?g.arena.ownHero:g.arena.enemyHero
  const used=new Set<import('../domain/factions.ts').School>()
  for(let i=0;i<step.amount&&!g.arena.closed;i++){
    const result=player.draw(step,used,g.random)
    g.history.draw(name,ally,result,result==='fatigue'?fatigue(g,player,hero):0)
    if(result==='miss')break
  }
  if(g.arena.closed||step.target!=='deck'||!step.frozenBonus)return
  const a=g.arena,foes=[ally?a.enemyHero:a.ownHero,...a.row(ally?1:0)]
  if(!foes.some(id=>g.states.get(id).freeze)){
    g.history.step(name+' · нет замороженного противника')
    return
  }
  const key=step.frozenBonus
  const spell=g.library.find(c=>c.cardId===key&&c.kind==='spell')??editedCard(key,originals)
  const added=player.hand.add({...spell})
  g.history.step(name+(added?' · в руку добавлено заклинание «'+spell.name+'»':' · рука заполнена'))
}
