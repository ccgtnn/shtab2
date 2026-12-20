import {pressure} from './pressure.ts'
import {tradeRisk} from './trades.ts'
import type {Match} from '../arena/match.ts'
import {heroPower,powerCost} from '../arena/heroPower.ts'
import {observe,settle,type Action} from './simulator.ts'

// Only count direct attacks. The caller passes a settled position for the acting seat.
export function direct(g:Match){
  return margin(g,false)>=0
}
function margin(g:Match,ignoreGuards:boolean){
  const a=g.arena,target=a.enemyHero
  const hits:number[]=[]
  if(g.states.allows(target,a.row(1),!ignoreGuards)){
    for(const id of [...a.row(0),a.ownHero]){
      const s=a.effective(id)
      if(!g.canAttack(id)||g.attacks.unitsOnly(id,s))continue
      const count=a.hero(id)?1:g.attacks.remaining(id,s)
      for(let i=0;i<count;i++)hits.push(a.power(id))
    }
  }
  const p=heroPower(g.powerFaction)
  if(p?.kind==='damage'&&!g.player?.powerUsed&&g.hand.mana>=powerCost&&g.states.allows(target,[],false))hits.push(p.amount)
  const defense=g.states.get(target)
  if(defense.barrier||defense.damageGuard)return -Infinity
  const shield=defense.divine&&hits.length?Math.min(...hits):0
  return hits.reduce((n,x)=>n+x,0)-shield-a.shown[target]-(defense.armor??0)
}

// Charge for spending versatile removal on a healthy hero, never for clearing a unit.
// A confirmed finish always supersedes this positional preference.
export function spent(g:Match,step:Action){
  if(step.kind!=='cast'||step.to!==g.arena.enemyHero)return 0
  const cards=g.hand.cards
  const card=cards.find(x=>x.id===step.id)?.card
  const recipe=card?.recipe
  if(!card||recipe?.effects.length!==1)return 0
  const steps=recipe.effects[0].steps,s=steps[0]
  if(steps.length!==1||!('action' in s)||s.action!=='damage'||s.target!=='chosenCharacter'||typeof s.amount!=='number')return 0
  // A discounted spell or a spare copy is easier to spend.
  if(g.hand.cost(card)<card.cost||cards.some(x=>x.id!==step.id&&x.card.recipe===recipe))return 0
  const life=g.arena.shown[step.to]+(g.states.get(step.to).armor??0)
  return s.amount*Math.min(1,Math.max(0,(life-12)/10))
}

// Pass on a separate, already masked board. Let the engine expire buffs, return
// borrowed units, tick burning and refresh attacks before judging the counterattack.
export function forecast(g:Match,material:(position:Match)=>number){
  if(g.arena.finished)return material(g)
  const next=observe(g)
  if(!next.turn()||next.locked&&!settle(next))return material(g)
  // Turn triggers can involve unknown draws and random effects. Never certify a win here.
  if(next.arena.finished)return -Math.sign(material(next))*5000
  const initial=material(next)
  const position=-initial+g.hand.mana*.04+2*g.secrets.count(g.arena.ownHero)
  const risk=direct(next)?1000:tradeRisk(next,initial,material,margin)
  return position-risk+(risk>=1000||next.arena.finished?0:pressure(next))
}
