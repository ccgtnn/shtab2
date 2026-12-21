import {combinations,formation,probe,conversion} from './combos.ts'
import {forecastRisk,replies} from './spellRisk.ts'
import {exposed,incoming} from './defense.ts'
import type {Evaluation} from './priorities.ts'
import {achieved,order,progress,reserve,type Objective} from './objectives.ts'
import {pressure,opportunity} from './continuations.ts'
import {simulate,finish,attackLine} from './finish.ts'
import {resources,carry,spareDraw} from './future.ts'
import type {Match} from '../arena/match.ts'
import {actions,type Action} from './simulator.ts'

const win=100000
// Values are in approximate points of hero damage. Immediate threats weigh
// more than the same attack on a frozen minion.
export function evaluate(g:Match){
  const a=g.arena
  if(a.finished)return !a.shown[a.ownHero]?(!a.shown[a.enemyHero]?0:-win):win
  function value(side:0|1){
    const hero=side?a.enemyHero:a.ownHero
    const p=side?g.duel!.rival:g.duel!.active
    const life=a.shown[hero]+(g.states.get(hero).armor??0)
    const gear=g.gear.slot(p.seat)
    let score=life+Math.min(life,10)*.55+p.hand.cards.length*1.25
    score+=resources(g,hero,p.maximum)
    if(gear)score+=gear.weapon.attack*(.5+.55*gear.remaining)
    for(const id of a.row(side)){
      const s=a.effective(id)
      // Simulated attacks already score their damage. Only lasting attack remains on board.
      const attack=a.power(id,'afterTurn')
      const temporary=s.deltas?.reduce((sum,d)=>sum+(d.duration==='turn'?d.health:0),0)??0
      const health=temporary>0?Math.min(a.shown[id],Math.max(1,a.maxHealth(id)-temporary)):a.shown[id]
      const power=attack*(s.windfury?1.7:1)
      if(s.skipAttack&&!s.freeze)score-=attack*.8
      score+=power*(s.freeze ? .65 : 1.45)+health*.78+(s.armor??0)*.7+
        (s.divine?2:0)+(s.taunt?1:0)+(s.poison?2:0)+(s.rebirth?2:0)+(s.lifesteal?1:0)
    }
    return score
  }
  return value(0)-value(1)+g.secrets.count(a.ownHero)*2+g.hand.mana*.04
}

// Keep a buff in the beam long enough to try the attack, without scoring unused damage.
function potential(g:Match){
  const a=g.arena
  let extra=0
  for(const id of a.row(0)){
    const s=g.states.get(id)
    if((s.attackOverride||s.turnAttack||s.deltas?.some(d=>d.duration==='turn'))&&g.canAttack(id)){
      extra+=Math.max(0,a.power(id)-a.power(id,'afterTurn'))
    }
  }
  return extra
}

type Line={reach:number,setup:number,priority:number,game:Match,steps:Action[],value:number,earned:number,uncertain:boolean}
// Preserve the highest evaluation, then explore complementary lines. Two
// different damage totals can represent opposite orders of summon and buff.
function continuations(sorted:Line[],initial:number,goal?:Objective){
  if(sorted.length<=4)return sorted
  const keep=new Set([sorted[0]])
  const setup=sorted.reduce((a,b)=>a.setup>=b.setup?a:b)
  if(setup.setup)keep.add(setup)
  // Save a low-cost line that leaves mana for removal after trading.
  if(goal==='clear'){
    const trades=sorted.filter(x=>{
      const last=x.steps.at(-1)
      return last?.kind==='attack'&&last.to!==x.game.arena.enemyHero
    })
    if(trades.length)keep.add(trades.reduce((a,b)=>a.game.hand.mana>=b.game.hand.mana?a:b))
  }
  const threats=goal==='clear'?[]:sorted.filter(x=>x.reach>initial).sort((a,b)=>b.reach-a.reach)
  if(threats.length){
    keep.add(threats[0])
    const other=threats.find(x=>x.reach<threats[0].reach)
    if(other&&!setup.setup)keep.add(other)
  }
  return [...keep,...sorted.filter(x=>!keep.has(x))].slice(0,4)
}

export function* search(position:Match,budget=96,secretRisk=false,bonus?:Evaluation,goal?:Objective){
  const battle=!goal&&!secretRisk
  const options=goal?undefined:replies(position)
  const setup=battle?formation(position,options):undefined
  const risk=goal?undefined:forecastRisk(position,options)
  function scoreOf(g:Match,reach:number){
    if(!goal){
      if(g.arena.finished)return evaluate(g)
      // Prefer escaping visible lethal over collecting board value. Terminal
      // wins still outrank every estimate and puzzle scoring stays independent.
      const damage=incoming(g)
      return evaluate(g)+(bonus?.(g)??0)+(setup?.(g)??0)-(exposed(g,damage)?200:risk!(g,damage))
    }
    if(achieved(g,goal))return win
    if(g.arena.closed)return -win
    return progress(g,goal,reach)*10+evaluate(g)*.2
  }
  const initial=pressure(position),base=scoreOf(position,initial)
  let best:Line={reach:initial,setup:0,priority:base,game:position,steps:[],value:base,earned:0,uncertain:false}
  let draw:Action|undefined
  let frontier=[best],visited=0,focused=false
  const plans=battle?combinations(position).map(pair=>({pair,keep:best})):[]
  // Search a bounded number of continuations. Always replan after a real move.
  for(let depth=0;depth<12&&frontier.length&&visited<budget;depth++){
    const children:Line[]=[]
    const queues=frontier.map(({game})=>goal?order(game,goal,actions(game)):actions(game))
    // Reserve visits for deeper combinations. In battle only limit siblings
    // of the focused attack, leaving the first ply and all its replies intact.
    if(battle&&depth===0)bonus?.prioritize?.(position,queues[0])
    if(focused)order(frontier[0].game,'win',queues[0])
    if(depth>0&&(goal||focused)){
      const width=Math.max(4,Math.ceil((budget-visited)/(2*frontier.length)))
      for(const queue of focused?queues.slice(1):queues)if(queue.length>width)queue.length=width
    }
    while(visited<budget&&queues.some(q=>q.length)){
      for(const [i,line] of frontier.entries()){
        const step=queues[i].shift()
        if(!step||visited>=budget)continue
        if(visited&&visited%4===0)yield
        visited++
        const result=simulate(line.game,step)
        if(!result)continue
        const {game}=result,uncertain=line.uncertain||result.uncertain
        if(!goal&&depth===0&&step.kind==='power'&&spareDraw(position,game))draw=step
        const earned=goal?0:line.earned+carry(line.game,game,step)+conversion(line.game,game,step)
        const reach=pressure(game)
        const score=scoreOf(game,reach)+(game.arena.finished?0:earned)
        const value=uncertain&&score===win?base+25:score
        const next={game,steps:[...line.steps,step],value,earned,uncertain,
          reach,setup:opportunity(line.game,game),priority:value+(goal?reserve(game,goal):potential(game))}
        if(value>best.value)best=next
        if(!uncertain&&!game.arena.closed)for(const item of plans){
          if(value<=item.keep.value)continue
          const hand=game.hand.cards
          if(hand.some(c=>c.id===item.pair.first)&&hand.some(c=>c.id===item.pair.last))item.keep=next
        }
        if(score===win&&!uncertain)return {steps:next.steps,visited,lethal:!secretRisk&&game.arena.shown[game.arena.enemyHero]===0}
        if(battle&&!uncertain&&reach>=0&&(depth===0||line.reach<0)&&!game.arena.closed){
          const tail=yield* finish(game,visited,budget)
          visited=tail.visited
          if(tail.steps.length)return {steps:[...next.steps,...tail.steps],visited,lethal:true}
        }
        if(!game.arena.closed&&!(goal&&score===win))children.push(next)
      }
    }
    if(visited>=budget)break
    children.sort((a,b)=>b.priority-a.priority)
    frontier=continuations(children,initial,goal)
    const strike=battle?attackLine(children,initial):undefined
    focused=!!strike
    if(strike)frontier=[strike,...frontier.filter(x=>x!==strike)].slice(0,4)
  }
  // Use only unspent visits. Compare alternatives independently so that a
  // single starter cannot earn several overlapping bonuses.
  let high=best.value
  const limit=Math.min(budget,visited+4)
  for(const {pair,keep} of plans){
    if(visited+2>limit||keep.value+4<=high||plans.length===1&&keep===best)continue
    yield
    const result=probe(keep.game,pair)
    visited+=result.visited
    const score=keep.value+result.gain
    if(score>high){best=keep;high=score}
  }
  const steps=!best.steps.length&&draw?[draw]:best.steps
  return {steps,visited,lethal:false}
}

// Synchronous driver for headless simulations. The browser resumes the same
// generator within its frame budget, so speed never changes the chosen move.
export function plan(position:Match,budget=96,secretRisk=false,bonus?:Evaluation,goal?:Objective){
  const work=search(position,budget,secretRisk,bonus,goal)
  let result=work.next()
  while(!result.done)result=work.next()
  return result.value
}
