import test from 'node:test'
import assert from 'node:assert/strict'
import {scenarios,startScenario} from '../src/lab/strategyCases.ts'
import {judge} from '../src/lab/strategyJudge.ts'
import {actions} from '../src/ai/simulator.ts'
import {advance} from '../src/lab/positions.ts'

// Hand and row indices refer to the moment each command is issued.
// Reference lines never enter the benchmark Worker.
const attack=(index=0)=>g=>({kind:'attack',id:g.arena.row(0).find(id=>g.canAttack(id)),to:g.arena.row(1)[index]??g.arena.enemyHero})
const cast=(index=0,target=g=>g.arena.enemyHero)=>g=>({kind:'cast',id:g.hand.cards[index].id,to:target(g)})
const summon=g=>({kind:'summon',id:g.hand.cards[0].id,to:-1,slot:0})
const ally=g=>g.arena.row(0)[0],free=()=>-1
const lines=[
  [[attack(1)]],[[attack()]],[[cast(0,g=>g.arena.row(1)[1])]],[[()=>({kind:'power',to:-1})]],[[attack(),attack()]],
  [[],[cast(),cast()]],[[summon],[cast(1,ally),cast(1,ally),attack()]],
  [[cast(0,free)],[cast(0,free),attack(),attack()]],[[summonLast],[cast(),cast()]],
  [[summon],[cast(1,ally),attack(),attack()]],
  [[attack()]],[[attack(1)]],[[attack()]],[[attack()]],[[attack(1)]]
]
function summonLast(g){return {...summon(g),id:g.hand.cards[2].id}}

for(const [i,s] of scenarios.entries())test('reference and passing control · '+s.title,()=>{
  const combo=s.group==='Комбинации'
  assert.equal(judge(startScenario(s),combo,()=>{}),false)
  let turn=0
  assert.ok(judge(startScenario(s),combo,g=>{
    for(const command of lines[i][turn++]){
      const move=command(g)
      assert.ok(actions(g).some(a=>JSON.stringify(a)===JSON.stringify(move)),JSON.stringify(move))
      advance(g,move)
    }
  }))
})
