// Read one tournament from stdin, including results gathered in separate round ranges.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {second} from '../src/release/second.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {playDecks} from '../src/release/duelDecks.ts'

const games=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
const {mode,budget}=games[0]
const pool=discoveryCatalog({})
const decks=playDecks(pool).filter(d=>d.cards.some(c=>second.active.has(c.art)))
const schedule=new Map()
const rounds=new Set()
const stats=decks.map(d=>({deck:d.id,games:0,wins:0,first:0,second:0,powers:0}))
const matrix=decks.map(()=>decks.map(()=>0))
const seen=new Map(),played=new Map()
const count=(map,art)=>map.set(art,(map.get(art)??0)+1)
let firstWins=0,draws=0,turns=0
for(const g of games){
  assert.ok(g.mode===mode&&g.budget===budget&&[-1,0,1].includes(g.winner))
  const ids=g.decks.map(id=>decks.findIndex(d=>d.id===id))
  assert.ok(ids.length===2&&ids.every(i=>i>=0)&&ids[0]!==ids[1])
  if(mode==='quest')assert.ok(g.decks.includes('awakening'))
  const key=[g.round,...ids].join('/')
  assert.ok(!schedule.has(key),'Duplicate game '+key)
  schedule.set(key,g.seed)
  rounds.add(g.round)
  turns+=g.turns
  if(g.winner===0)firstWins++
  if(g.winner===-1)draws++
  for(const [seat,i] of ids.entries()){
    const s=stats[i]
    s.games++
    s.powers+=g.powers[seat]
    if(g.winner===seat){
      s.wins++
      s[seat?'second':'first']++
      matrix[i][ids[1-seat]]++
    }
    for(const art of new Set(g.seen[seat]))count(seen,art)
    for(const art of new Set(g.played[seat]))count(played,art)
  }
}
for(const round of rounds){
  for(let i=0;i<decks.length;i++)for(let j=i+1;j<decks.length;j++){
    if(mode==='quest'&&decks[i].id!=='awakening'&&decks[j].id!=='awakening')continue
    const seed=schedule.get([round,i,j].join('/'))
    assert.ok(seed!==undefined&&seed===schedule.get([round,j,i].join('/')),'Missing or mismatched pair')
  }
}
const cards=pool.filter(c=>second.active.has(c.art)).map(c=>({
  name:c.name,seen:seen.get(c.art)??0,played:played.get(c.art)??0
}))
console.log(JSON.stringify({mode,budget,games:games.length,firstWins,draws,turns,stats,matrix,cards,
  played:[...played].sort(),seen:[...seen].sort()},null,2))
