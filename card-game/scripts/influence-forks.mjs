// Counterfactuals for the saved influence experiment. No training or live games.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual as same} from 'node:util'
import {choose,play} from './model-influence.mjs'
import {adjustment,features,predict,schema,validate} from '../src/ai/model.ts'
import {observe} from '../src/ai/simulator.ts'
import {recording,positionAt,restore} from '../src/lab/positions.ts'
import {profiles} from '../src/lab/schedule.ts'
import {describe} from '../src/lab/series.ts'

export function replaceOne(prefix,seat,move,bonus){
  assert.equal(restore(prefix).duel.active.seat,seat)
  return play({...prefix,moves:[...prefix.moves,move]},seat,g=>choose(g,bonus).move)
}

const groups={
  hand:/^(affordable|spells|creatures|averageCost|self.cards|hand\.)/,
  mana:/^self\.(mana|powerUsed)$/,life:/\.(hp|armor)$/,
  ready:/^self\.(swings|readyDamage|faceDamage)$/,
  board:/\.(units|damage|health|shields|guards|poison|frozenUnits|wind|rebirth|drain|spellPower)$/
}
function diagnosis(g,m,normal){
  const x=features(observe(g),m.path)
  const fixed=[]
  for(const [name,re] of Object.entries(groups)){
    const mask=schema.map(key=>re.test(key))
    const {move}=choose(g,view=>{
      const input=features(view,m.path).map((v,i)=>mask[i]?x[i]:v)
      return 16*12*(predict(m,input)-.5)
    })
    if(same(normal,move))fixed.push(name)
  }
  return fixed
}

// Compare what was actually spent up to the pass, including any reordering.
// The snapshot is for reporting only. It is never passed to a policy.
export function remainder(record,k){
  const end=record.moves.indexOf(null,k)
  const prefix=positionAt(record,end<0?record.moves.length:end)
  const g=restore(prefix),a=g.arena
  const commands=prefix.moves.slice(k).map(m=>JSON.stringify(m)).sort()
  return {commands,mana:g.hand.mana,hand:g.hand.cards.length,units:a.row(0).length,
    enemyUnits:a.row(1).length,enemyLife:a.shown[a.enemyHero]+(g.states.get(a.enemyHero).armor??0)}
}

// If a single swap never suffices, force the first one, then try each
// subsequent disagreement on that new trajectory separately.
function followUp(start,seat,strong,first,expected){
  const prefix=positionAt(start,first.k)
  const g=restore(prefix)
  prefix.moves.push(choose(g).move)
  const tests=[]
  const replay=play(prefix,seat,state=>{
    const normal=choose(state).move,move=choose(state,strong).move
    if(!same(normal,move)){
      const outcome=replaceOne(prefix,seat,normal,strong)
      tests.push({turn:state.duel.turn,k:prefix.moves.length,score:outcome.score,
        moves:[normal,move].map(v=>describe(state,v??undefined,true))})
    }
    return move
  })
  assert.deepEqual(replay,expected)
  return tests
}

// Collect differences on the amplified policy's trajectory, not the baseline's.
function audit({pair,base,runs},m){
  const {seed,first,second,seat}=pair
  const start=()=>recording(seed,profiles[first].id,profiles[second].id)
  const expected=runs.find(r=>r.scale===16)
  assert.equal(start().decks[seat],m.path)
  const standard=adjustment(m,m.path),strong=view=>16*standard(view)
  const baseline=play(start(),seat,g=>choose(g).move)
  assert.equal(baseline.score,base.score)
  const record=start(),forks=[],swaps=[]
  const actual=play(record,seat,g=>{
    const normal=choose(g).move,move=choose(g,strong).move
    if(!same(normal,move)){
      const k=record.moves.length
      const prefix=positionAt(record,k)
      const swap=replaceOne(prefix,seat,normal,strong)
      swaps.push(swap)
      const item={k,turn:g.duel.turn,mana:g.hand.mana,
        moves:[normal,move].map(v=>describe(g,v??undefined,true)),swap:swap.score,
        standard:same(normal,choose(g,standard).move),fixed:diagnosis(g,m,normal)}
      if(!forks.length)item.reverse=replaceOne(prefix,seat,move).score
      forks.push(item)
    }
    return move
  })
  assert.equal(actual.score,expected.score)
  assert.equal(forks[0].k,expected.firstChange)
  assert.equal(actual.moves.findIndex((v,i)=>!same(v,baseline.moves[i])),expected.firstChange)
  for(const [i,f] of forks.entries()){
    const a=remainder(record,f.k),b=remainder({...record,moves:swaps[i].moves},f.k)
    f.reordered=same(a.commands,b.commands)
    f.delta=Object.fromEntries(['mana','hand','units','enemyUnits','enemyLife'].map(key=>[key,b[key]-a[key]]))
  }
  const extra=actual.score===0&&!forks.some(f=>f.swap===1)?followUp(record,seat,strong,forks[0],swaps[0]):[]
  return {extra,seed,seat,rival:profiles[seat?first:second].name,base:base.score,actual:actual.score,forks}
}

if(import.meta.main){
  const [file,log,part='0',parts='1']=process.argv.slice(2)
  const data=JSON.parse(readFileSync(file,'utf8'))
  const m=validate(data.models[1]),k=Number(part),n=Number(parts)
  assert(data.decisions&&m.generation===1&&!m.examples?.length)
  assert(Number.isInteger(k)&&Number.isInteger(n)&&k>=0&&k<n)
  const rows=readFileSync(log,'utf8').trim().split('\n').map(line=>JSON.parse(line))
  assert.equal(new Set(rows.map(r=>r.pair.seed+'/'+r.pair.seat)).size,60)
  assert.equal(rows.length,60)
  rows.sort((a,b)=>a.pair.seed-b.pair.seed||a.pair.seat-b.pair.seat)
  rows.filter(r=>r.base.score!==r.runs.find(v=>v.scale===16).score)
    .forEach((row,i)=>{if(i%n===k)console.log(JSON.stringify(audit(row,m)))})
}
