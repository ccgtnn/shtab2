import type {Match} from '../arena/match.ts'
import {cardRoles} from './profile.ts'

// A short-lived condition is worth saving only if its payoff is already
// visible in hand. Estimate future mana, never the draw or enemy hand.
export function combinations(g:Match){
  const hand=g.hand.cards
  if(hand.length<2)return
  const items=hand.map(({id,card})=>({id,card,cost:g.hand.cost(card),...cardRoles(card)}))
  const a=g.arena,foes=a.row(1)
  const ceiling=Math.min(10,g.player!.maximum+2)
  const pairs:{first:number,last:number,hold:number}[]=[]
  // Persistent setups can be played in advance. Only guide exploration,
  // without charging for deploying a permanent bonus on its own.
  for(const end of items){
    for(const start of items){
      if(start===end||start.cost+end.cost>g.hand.mana)continue
      if(start.gives.has('growth')&&end.needs.has('growth')||
        start.gives.has('armor')&&end.needs.has('armor')){
        pairs.push({first:start.id,last:end.id,hold:0})
      }
      if(start.gives.has('spell')&&end.card.recipe?.effects.some(e=>
        e.when==='spellCast'&&(!e.school||e.school===start.school))){
        pairs.push({first:end.id,last:start.id,hold:0})
      }
    }
  }
  for(const key of ['freeze','burn'] as const){
    const targets=key==='freeze'?foes:[...foes,a.enemyHero]
    if(!targets.length||targets.some(id=>a.effective(id)[key]))continue
    for(const end of items){
      if(!end.needs.has(key))continue
      const effects=end.card.recipe?.effects
      const trigger=key==='freeze'&&effects?.some(e=>e.when==='freezeEnemy')
      if(!trigger&&!effects?.some(e=>e.when==='play'||e.when==='enter'))continue
      for(const start of items){
        if(start===end||!start.gives.has(key))continue
        // A listener must enter before the event. It can be deployed early.
        const first=trigger?end:start,last=trigger?start:end
        const price=effects?.[0]?.price
        const discount=key==='freeze'&&price?.test.frozen&&price.test.side!=='ally'?Math.min(0,price.delta):0
        const cost=first.cost+Math.max(0,last.cost+discount)
        const ready=cost<=g.hand.mana
        if(!ready&&cost>ceiling)continue
        const wait=cost<=g.player!.maximum+1?1:2
        const hold=ready||trigger||hand.length>=10?0:wait===1?1.6:.9
        pairs.push({first:first.id,last:last.id,hold})
      }
    }
  }
  if(!pairs.length)return
  const best=Math.max(...pairs.map(p=>p.hold))
  return (next:Match)=>{
    const cards=next.hand.cards
    let kept=0,priority=0
    for(const p of pairs){
      const first=cards.some(c=>c.id===p.first),last=cards.find(c=>c.id===p.last)
      if(first===Boolean(last))kept=Math.max(kept,p.hold)
      // Prefer exploring the second step, but require the engine to prove
      // its value before selecting it. Never penalize a complete sequence.
      if(!first&&last&&next.hand.cost(last.card)<=next.hand.mana)priority=3
    }
    return {cost:best-kept,priority}
  }
}
