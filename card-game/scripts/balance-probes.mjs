// Compare a single legal action in the bot's public position and in the real match.
// Never pass the hidden draw pile to the planner.
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {actions,layout,observe,execute,settle} from '../src/ai/simulator.ts'
import {plan,evaluate} from '../src/ai/tactics.ts'
import {placeCreated} from '../src/arena/creation.ts'

const pool=discoveryCatalog({})
const card=art=>pool.find(c=>c.art==='vb2-'+art)
function probe(art){
  const c=card(art),g=new Match([],100,pool),deck=Array(12).fill(card('flawless-01'))
  g.startDuel(deck,deck,()=>.999)
  g.random=()=>.5
  while(g.hand.cards.length)g.hand.remove()
  g.hand.add(c)
  g.hand.setMana(c.cost)
  g.player.maximum=c.cost
  g.player.powerUsed=true
  if(art==='cult-03')placeCreated(g,card('flawless-07'),false)
  assert.ok(settle(g))
  const position=observe(g)
  const move=actions(position).find(m=>m.kind==='cast')
  assert.ok(move,c.name)
  const choice=plan(position).steps[0]?.kind??'pass'
  function result(match){
    const before=evaluate(match)
    assert.ok(execute(match,move,layout(match))&&settle(match,move))
    return {hand:match.hand.cards.length,delta:Number((evaluate(match)-before).toFixed(2))}
  }
  return {name:c.name,choice,simulation:result(position),actual:result(g)}
}
for(const id of ['cult-01','growth-03','cult-03','flawless-20','cult-18'])console.log(JSON.stringify(probe(id)))
