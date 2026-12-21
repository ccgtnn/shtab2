import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {profile} from './specialist-audit.mjs'
import {profiles} from '../src/lab/schedule.ts'
import {advance,restore,maxTurns,maxCommands} from '../src/lab/positions.ts'
import {describe} from '../src/lab/series.ts'
import {observe} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'
import {features,schema,adjustment,predict} from '../src/ai/model.ts'

function choose(g,bonus){
  return plan(observe(g),96,g.secrets.count(g.arena.enemyHero)>0,bonus).steps[0]??null
}
// Swap exactly one command. Resume the receiving policy even on the same turn.
function resume(prefix,seat,move,bonus){
  const g=restore(prefix)
  advance(g,move)
  let count=0
  while(!g.arena.closed){
    assert(++count<=maxTurns*maxCommands&&g.duel.turn<=maxTurns)
    advance(g,choose(g,g.duel.active.seat===seat?bonus:undefined))
  }
  const a=g.arena
  const winner=a.shown[a.ownHero]?g.duel.active.seat:a.shown[a.enemyHero]?g.duel.rival.seat:-1
  return winner<0?.5:Number(winner===seat)
}

function inspect(index){
  const {id,rows,models,replay}=profile(index)
  const bonuses=models.map(m=>adjustment(m,id))
  for(let i=0;i<30;i++){
    if(rows[1].values[i]===rows[3].values[i])continue
    const a=replay(i,1),b=replay(i,3)
    const k=a.record.moves.findIndex((m,j)=>!same(m,b.record.moves[j]))
    assert(k>=0&&k<b.record.moves.length)
    const prefix={...a.record,moves:a.record.moves.slice(0,k)}
    const g=restore(prefix),seat=a.seat
    assert.equal(g.duel.active.seat,seat)
    const one=a.record.moves[k],three=b.record.moves[k]
    assert.deepEqual(choose(g,bonuses[0]),one)
    assert.deepEqual(choose(g,bonuses[2]),three)
    const result={id,i,seed:prefix.seed,seat,turn:g.duel.turn,k,old:a.score,new:b.score,
      moves:[one,three,choose(g)].map(m=>describe(g,m??undefined,true)),
      swap3:resume(prefix,seat,one,bonuses[2]),swap1:resume(prefix,seat,three,bonuses[0])}
    // Diagnostic only: keep one group constant across the search tree.
    const root=features(observe(g),id)
    result.fixed={}
    for(const [label,re] of Object.entries({
      hand:/^(affordable|spells|creatures|averageCost|self.cards)$/,
      mana:/^self\.(mana|powerUsed)$/,life:/\.(hp|armor)$/,
      board:/\.(units|damage|health|shields|guards|poison|frozenUnits|wind|rebirth|drain)$/,
    })){
      const mask=schema.map(name=>re.test(name))
      const move=choose(g,view=>{
        const x=features(view,id).map((v,j)=>mask[j]?root[j]:v)
        return 12*(predict(models[2],x)-.5)
      })
      result.fixed[label]=same(move,one)?1:same(move,three)?3:0
    }
    console.log(JSON.stringify(result))
  }
}
for(const i of process.argv.length>3?process.argv.slice(3).map(Number):profiles.keys())inspect(i)
