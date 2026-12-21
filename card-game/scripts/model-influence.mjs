// Offline intervention on the scalar value adjustment only. No model updates.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual as same} from 'node:util'
import {adjustment,validate} from '../src/ai/model.ts'
import {observe,actions} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'
import {recording,restore,advance,maxTurns,maxCommands} from '../src/lab/positions.ts'
import {profiles,scheduled} from '../src/lab/schedule.ts'
import {controlBudget} from '../src/lab/selection.ts'

export const scales=[1,4,16]
export function choose(g,bonus){
  const result=plan(observe(g),controlBudget,g.secrets.count(g.arena.enemyHero)>0,bonus)
  assert(result.visited<=controlBudget)
  return {move:result.steps[0]??null,lethal:result.lethal}
}
export function play(record,seat,decide){
  const g=restore(record)
  let count=record.moves.length-record.moves.lastIndexOf(null)-1
  while(!g.arena.closed){
    assert(g.duel.turn<=maxTurns&&++count<=maxCommands)
    const move=g.duel.active.seat===seat?decide(g):choose(g).move
    advance(g,move)
    record.moves.push(move)
    if(!move)count=0
  }
  const a=g.arena
  const winner=a.shown[a.ownHero]?g.duel.active.seat:a.shown[a.enemyHero]?g.duel.rival.seat:-1
  return {score:winner<0?.5:Number(winner===seat),moves:record.moves}
}

export function trial(pair,model){
  const {seat,seed,first,second}=pair
  const record=recording(seed,profiles[first].id,profiles[second].id)
  assert.equal(model.path,record.decks[seat])
  assert(!model.examples?.length,'Priority examples would confound the scalar comparison')
  const bonus=adjustment(model,model.path)
  const variants=scales.map(scale=>({scale,changed:0,missed:0,found:0,firstChange:-1}))
  const spreads=[]
  let decisions=0,lethals=0
  // Probe all policies on exactly the same positions, following only the
  // unmodified tactician. Include voluntary passes, exclude forced passes.
  const base=play(record,seat,g=>{
    decisions++
    if(!actions(observe(g)).length)return null
    const ref=choose(g)
    if(ref.lethal)lethals++
    for(const v of variants){
      let lo=Infinity,hi=-Infinity
      const alt=choose(g,view=>{
        const value=bonus(view)
        lo=Math.min(lo,value)
        hi=Math.max(hi,value)
        return v.scale*value
      })
      if(v.scale===1)spreads.push(hi-lo)
      if(ref.lethal&&!alt.lethal)v.missed++
      if(!ref.lethal&&alt.lethal)v.found++
      if(same(ref.move,alt.move))continue
      v.changed++
      if(v.firstChange<0)v.firstChange=record.moves.length
    }
    return ref.move
  })
  // After the first difference, replay the shared prefix and let both bots
  // replan on their own trajectory. Never substitute later reference actions.
  const runs=variants.map(v=>{
    const outcome=v.firstChange<0?base:play({...record,moves:base.moves.slice(0,v.firstChange)},seat,
      g=>choose(g,view=>v.scale*bonus(view)).move)
    if(v.firstChange>=0)assert(!same(outcome.moves[v.firstChange],base.moves[v.firstChange]))
    return {...v,...outcome}
  })
  return {pair,decisions,lethals,spreads,base,runs}
}

if(import.meta.main){
  const [file,part='0',parts='1']=process.argv.slice(2)
  const data=JSON.parse(readFileSync(file,'utf8'))
  assert(data.decisions)
  const m=validate(data.models[1]),index=profiles.findIndex(p=>p.id===m.path)
  assert(index>=0&&m.generation===1)
  const k=Number(part),n=Number(parts)
  assert(Number.isInteger(k)&&Number.isInteger(n)&&k>=0&&k<n)
  for(let i=0;i<60;i++){
    if(Math.floor(i/2)%n!==k)continue
    const pair=scheduled(i,1422000010+100*index,index,-1,true)
    const result=trial(pair,m)
    console.log(JSON.stringify(result,(key,value)=>key==='moves'?undefined:value))
  }
}
