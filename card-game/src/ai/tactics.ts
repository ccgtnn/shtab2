import {direct,forecast,spent} from './forecast.ts'
import type {Match} from '../arena/match.ts'
import {actions,execute,layout,observe,settle,type Action} from './simulator.ts'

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
    let score=life*.75+Math.min(life,12)*.75+p.hand.cards.length*1.25
    if(gear)score+=gear.weapon.attack*(.5+.55*gear.remaining)
    for(const id of a.row(side)){
      const s=a.effective(id)
      const power=a.power(id)*(s.windfury?1.7:1)
      score+=power*(s.freeze ? .65 : 1.45)+a.shown[id]*.92+(s.armor??0)*.7+
        (s.divine?2:0)+(s.taunt?1:0)+(s.poison?2:0)+(s.rebirth?2:0)+(s.lifesteal?1:0)
    }
    return score
  }
  return value(0)-value(1)
}

type Line={game:Match,steps:Action[],value:number,uncertain:boolean,cost:number}
export function* search(position:Match,budget=96,secretRisk=false,bonus?:(g:Match)=>number){
  const scoreOf=(g:Match)=>forecast(g,evaluate)+(bonus&&!g.arena.finished?bonus(g):0)
  const base=scoreOf(position)
  let best:Line={game:position,steps:[],value:base,uncertain:false,cost:0}
  let frontier=[best],visited=0
  // On a crowded board breadth alone can spend the entire budget on two attacks.
  // Verify a direct finish with the engine before branching into trades.
  if(direct(position)){
    let game=position
    const steps:Action[]=[]
    while(visited<budget){
      const step=actions(game).find(s=>(s.kind==='attack'||s.kind==='power')&&s.to===game.arena.enemyHero)
      if(!step)break
      if(visited&&visited%4===0)yield
      visited++
      game=observe(game)
      let random=false
      game.random=()=>{random=true;return .5}
      if(!execute(game,step,layout(game))||!settle(game,step)||random)break
      steps.push(step)
      if(visited===budget&&!game.arena.finished)return {steps,visited,lethal:false}
      if(game.arena.finished){
        if(evaluate(game)===win)return {steps,visited,lethal:!secretRisk}
        break
      }
    }
  }
  // Search a bounded number of continuations. Always replan after a real move.
  for(let depth=0;depth<12&&frontier.length&&visited<budget;depth++){
    const children:(Line&{priority:number})[]=[]
    const queues=frontier.map(line=>actions(line.game))
    while(visited<budget&&queues.some(q=>q.length)){
      for(const [i,line] of frontier.entries()){
        const step=queues[i].shift()
        if(!step||visited>=budget)continue
        if(visited&&visited%4===0)yield
        visited++
        const game=observe(line.game)
        let uncertain=line.uncertain
        game.random=()=>{uncertain=true;return .5}
        if(!execute(game,step,layout(game))||!settle(game,step))continue
        const score=scoreOf(game)
        const cost=line.cost+spent(line.game,step)
        const value=uncertain&&score===win?base+25:score-cost
        const next={game,steps:[...line.steps,step],value,uncertain,cost}
        if(value>best.value)best=next
        if(score===win&&!uncertain)return {steps:next.steps,visited,lethal:!secretRisk}
        if(!game.arena.closed){
          // Expiring buffs have no end-of-turn value but may set up an immediate kill.
          const priority=direct(game)?win:value
          children.push({...next,priority})
        }
      }
    }
    frontier=children.sort((a,b)=>b.priority-a.priority).slice(0,4)
  }
  return {steps:best.steps,visited,lethal:false}
}

// Synchronous driver for headless simulations. The browser resumes the same
// generator within its frame budget, so speed never changes the chosen move.
export function plan(position:Match,budget=96,secretRisk=false,bonus?:(g:Match)=>number){
  const work=search(position,budget,secretRisk,bonus)
  let result=work.next()
  while(!result.done)result=work.next()
  return result.value
}
