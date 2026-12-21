import test from 'node:test'
import assert from 'node:assert/strict'
import {playDecks} from '../src/release/duelDecks.ts'
import {game} from '../src/lab/series.ts'
import {pairing} from '../src/lab/schedule.ts'
import {features} from '../src/ai/model.ts'
import {observe} from '../src/ai/simulator.ts'
import {positionAt,restore,recording} from '../src/lab/positions.ts'
import {attempt,checkSolution,fromReplay,trainingSet} from '../src/lab/puzzles.ts'

function play(){
  const it=game(pairing(0,54,1,2),[null,null],6)
  let step=it.next()
  while(!step.done)step=it.next()
  return step.value
}
const result=play(),tape=JSON.parse(JSON.stringify(result.record))
test('A lab round trip restores both seats before decisions without future moves',()=>{
  assert.equal(tape.moves.length,result.frames.length)
  assert.deepEqual(tape.decks,['mammoths','ice'])
  for(const index of [0,tape.moves.indexOf(null)+1,Math.floor(tape.moves.length/2),tape.moves.length-1]){
    const p=positionAt(tape,index)
    assert.equal(p.moves.length,index)
    const g=restore(p),sample=result.samples[index]
    assert.deepEqual(features(observe(g),p.decks[g.player.seat]),sample.x)
    assert.ok(!g.arena.closed)
    if(index){
      const f=result.frames[index-1]
      for(const player of g.duel.players){
        const saved=f.players[player.seat]
        assert.equal(player.hand.cards.length,saved.cards)
        assert.equal(player.hand.mana,saved.mana)
      }
    }
  }
  assert.ok(restore(tape).arena.closed)
})
test('Preset IDs support both releases and private state stays out of observations',()=>{
  const p=recording(71,'awakening','fanatics')
  const g=restore(p),h=restore(p)
  assert.equal(g.hand.cards[0].card.art,'vb2-cult-01')
  assert.deepEqual(g.player.deckSnapshot(),h.player.deckSnapshot())
  assert.ok(g.opposingHand.cards.some(x=>x.card.cost===0))
  assert.ok(observe(g).opposingHand.cards.every(x=>x.card.name==='?'))
  g.hand.remove()
  assert.equal(restore(p).hand.cards.length,h.hand.cards.length)
})
test('Malformed and stale recordings cannot silently change a position',()=>{
  const p=positionAt(tape,0)
  for(const bad of [{version:2},{rules:'old'},{seed:1.2},{seed:-1},{decks:['ice','oops']},
    {moves:[{kind:'attack',id:999,to:0}]},{moves:[{kind:'power',to:-1}]},
    {moves:[{}]},{moves:[...tape.moves,null]},{moves:Array(4921).fill(null)}]){
    assert.throws(()=>restore({...p,...bad}))
  }
  for(const i of [-1,.5,tape.moves.length+1])assert.throws(()=>positionAt(tape,i))
})
test('The last winning turn can be checked independently of the original bot',()=>{
  const start=tape.moves.lastIndexOf(null)+1
  const position=positionAt(tape,start)
  const puzzle={position,goal:'win',set:'exam'}
  assert.equal(checkSolution(puzzle,[]),false)
  assert.equal(checkSolution(puzzle,tape.moves.slice(start)),true)
  assert.throws(()=>checkSolution(puzzle,[null]))
  assert.throws(()=>checkSolution({...puzzle,position:tape},[]))
  assert.throws(()=>checkSolution({...puzzle,set:'other'},[]))
  assert.throws(()=>checkSolution({...puzzle,goal:'unknown'},[]))
  assert.throws(()=>checkSolution({...puzzle,goal:'clear',position:positionAt(tape,0)},[]))
  const answer=attempt(puzzle,96)
  assert.equal(answer.solved,checkSolution(puzzle,answer.moves))
  assert.equal(position.moves.length,start)
})
test('A clear is checked on the board, without disclosing the recorded solution',()=>{
  const i=result.frames.findIndex((f,n)=>n>0&&tape.moves[n]&&
    result.frames[n-1].players[1-f.seat].units.length&&!f.players[1-f.seat].units.length)
  assert.ok(i>0)
  const puzzle=fromReplay(tape,i,'clear','training')
  assert.equal(puzzle.position.moves.length,i)
  assert.equal(checkSolution(puzzle,[]),false)
  assert.equal(checkSolution(puzzle,[tape.moves[i]]),true)
  assert.throws(()=>checkSolution(puzzle,[tape.moves[i],tape.moves[i]]))
})
test('Training excludes exam deals, even if a different step is selected',()=>{
  const exam=fromReplay(tape,1,'win','exam')
  const other=fromReplay(recording(72,'awakening','machine'),0,'win','training')
  const sibling=fromReplay(tape,2,'win','training')
  assert.deepEqual(trainingSet([exam,other]),[other])
  assert.throws(()=>trainingSet([sibling,exam]))
})

test('Every current preset can start on either side of a recorded game',()=>{
  const decks=playDecks([])
  assert.equal(decks.length,16)
  for(const {id,faction} of decks){
    const g=restore(recording(123,id,id))
    for(const p of g.duel.players){
      assert.equal(p.faction,faction)
      assert.equal(p.roster.length,30)
    }
  }
})
