import {unitValue} from './unitValue.ts'
import type {Match} from '../arena/match.ts'
import {heroPower,powerTargets} from '../arena/heroPower.ts'
import {accepts} from '../arena/targets.ts'
import {execute,layout,settle,type Action} from './simulator.ts'

type Hit={move:Action,damage:number,cost:number,poison:boolean,repeat:boolean}

// Only rank candidates here. The engine resolves the selected exchange, including
// retaliation, health-based attack, auras, death triggers and the new target list.
function hits(g:Match,to:number,attackers:number[],ping:number){
  const a=g.arena,list:Hit[]=[]
  if(ping)list.push({move:{kind:'power',to},damage:ping,cost:.25,poison:false,repeat:false})
  const counter=a.power(to)
  for(const id of attackers){
    if(!accepts(g,'attack',to,id))continue
    const hero=a.hero(id),hp=a.shown[id],damage=a.power(id),s=a.effective(id)
    const loss=g.states.damage(id,counter,hp,hero?undefined:to)
    const dies=loss.poison||loss.hp>=hp
    if(hero&&dies)continue
    const cost=dies?unitValue(g,id):loss.hp*.92+loss.armor*.7+(loss.block==='divine'?2:0)
    list.push({move:{kind:'attack',id,to},damage,cost,poison:!!s.poison,
      repeat:!dies&&!hero&&g.attacks.remaining(id,s)>1})
  }
  return list
}

type Margin=(g:Match,ignoreGuards:boolean)=>number
function reply(g:Match,margin:Margin){
  const a=g.arena,targets=a.row(1)
  const attackers=[...a.row(0),a.ownHero].filter(id=>g.canAttack(id))
  const power=heroPower(g.powerFaction)
  const ping=power?.kind==='damage'?power.amount:0
  const pings=ping?powerTargets(g):[]
  if(!attackers.length&&!pings.length)return
  // Rank a sacrifice above a free kill if it can leave enough damage for lethal.
  // The estimate only orders moves. Recheck the actual board after each action.
  const spare=targets.some(id=>g.states.get(id).taunt)?margin(g,true):-Infinity
  let best=0,move:Action|undefined
  for(const to of targets){
    const s=a.effective(to)
    if(s.cloak||s.barrier||s.damageGuard)continue
    const options=hits(g,to,attackers,pings.includes(to)?ping:0)
    if(!options.length)continue
    const hp=a.shown[to]+(s.armor??0),value=unitValue(g,to)
    // Preserve large attackers for a possible finish behind a guard.
    const priority=s.taunt?100:0
    function consider(first:Hit,cost:number,total=first.damage){
      const opens=s.taunt&&total<=spare
      const score=(opens?1000:priority)+value-cost-.15*first.damage
      if(score>best){best=score;move=first.move}
    }
    for(const hit of options){
      if(!s.divine&&(hit.poison||hit.damage>=hp)){
        consider(hit,hit.cost)
        continue
      }
      const remaining=s.divine?hp:hp-hit.damage
      for(const follow of options){
        if(follow===hit&&!hit.repeat)continue
        if(follow.poison||follow.damage>=remaining)consider(hit,hit.cost+follow.cost,hit.damage+follow.damage)
      }
    }
  }
  return move
}

// Consume only the disposable post-pass simulation. Never branch on hidden cards.
// The opponent can stop after any prefix. Recheck lethal after each guard falls.
export function tradeRisk(next:Match,initial:number,material:(g:Match)=>number,margin:Margin){
  let gain=0,foregone=0
  for(let i=0;i<3;i++){
    if(!next.arena.row(1).length)break
    const step=reply(next,margin)
    if(!step)break
    // A trade also consumes damage the attacker could have dealt to the hero.
    const a=next.arena
    if(step.kind==='attack'&&accepts(next,'attack',a.enemyHero,step.id)){
      foregone+=.75*a.power(step.id)
    }
    if(!execute(next,step,layout(next))||!settle(next,step))break
    if(next.arena.finished)return material(next)>0?1000:gain
    if(margin(next,false)>=0)return 1000
    gain=Math.max(gain,(material(next)-initial-foregone)*.7)
  }
  return gain
}
