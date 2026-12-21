import {peekTurn} from './peek.ts'
import {heroPower} from './heroPower.ts'
import {answer,execute,type Action} from '../ai/simulator.ts'
import {search} from '../ai/tactics.ts'
import {secretStep} from './secrets.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'

// Advance only on the existing battle clock. A paused or replaced duel has no
// queued commands, and every choice uses the new public state after resolution.
export function opponent(g:Match,update:()=>void){
  const banner=document.getElementById('botMove')!
  let bonus:((g:Match)=>number)|undefined
  let view=peekTurn(0)
  function setEvaluation(value:typeof bonus,peek?:{percent:number,memory:boolean}){
    bonus=value
    view=peekTurn(peek?.percent??0,undefined,peek?.memory)
    thinking=undefined
  }
  let previous:Match['duel']
  let turn=0,delay=0
  let last:Action|undefined
  let thinking:ReturnType<typeof search>|undefined
  function active(){return g.duel?.active.seat===1}
  function tick(dt:number,b:Board){
    if(!active()||g.arena.closed)return false
    if(g.duel!==previous||g.duel!.turn!==turn){
      previous=g.duel
      turn=g.duel!.turn
      last=undefined
      thinking=undefined
      delay=660
      banner.textContent='Обдумывает ход…'
    }
    if(g.decisions.pending){
      const offer=g.decisions.pending
      g.decisions.answer(offer,answer(offer,g))
      update()
      return true
    }
    if(g.choosing&&last?.kind==='summon'){
      g.chooseCry(last.to)
      update()
      return true
    }
    if(g.locked||g.play.active||g.strike||g.casting)return true
    delay-=Math.min(dt,100)
    if(delay>0)return true
    thinking??=search(view(g),96,g.secrets.count(g.arena.enemyHero)>0,bonus)
    const start=performance.now()
    let result=thinking.next()
    while(!result.done&&performance.now()-start<6)result=thinking.next()
    if(!result.done)return true
    thinking=undefined
    const move=result.value.steps[0]
    const card=move&&move.kind!=='attack'&&move.kind!=='power'?g.hand.cards.find(x=>x.id===move.id)?.card:undefined
    if(move&&execute(g,move,b)){
      last=move
      delay=460
      banner.textContent='ИИ · '+(move.kind==='power'?heroPower(g.duel!.active.faction)!.name:card?(secretStep(card)?'Секрет':card.name):'Атака')
    }else g.turn()
    update()
    return true
  }
  return {active,tick,setEvaluation}
}
