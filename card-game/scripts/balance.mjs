// node scripts/balance.mjs [rounds] [budget] [firstRound] [base|quest|draw]
// One JSON object per game. Repeat each deal with seats swapped.
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {playDecks,shuffleSource} from '../src/release/duelDecks.ts'
import {checkDeck} from '../src/domain/deckBuilder.ts'
import {layout,observe,execute,settle} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'

const pool=discoveryCatalog({})
const decks=playDecks(pool).filter(d=>['sun','growth','mirage','cult','flawless'].includes(d.faction))
assert.equal(decks.length,10)
for(const d of decks)assert.ok(checkDeck({...d,ids:d.cards.map(c=>c.cardId)},pool).ready,d.id)

function shuffled(cards,rng){
  const pile=cards.slice()
  for(let i=pile.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    const other=pile[j]
    pile[j]=pile[i]
    pile[i]=other
  }
  return pile
}

function run(pair,piles,seed,budget){
  const g=new Match([],100,pool),a=g.arena
  g.random=shuffleSource(String(seed+21827))
  g.startDuel(piles[0],piles[1],()=>.99999,pair.map(d=>d.faction))
  const d=g.duel,played=[[],[]],powers=[0,0],seen=[new Set(),new Set()]
  if(mode==='draw')assert.equal(d.players[1].draw(),'card')
  let step=0
  assert.ok(settle(g))
  while(!a.closed){
    const {turn,active:{seat}}=d
    assert.ok(turn<=120&&++step<=40,'Action limit')
    for(const {card} of g.hand.cards)seen[seat].add(card.art)
    const board=layout(g)
    const opener=mode==='quest'&&turn<=2&&step===1&&g.hand.cards.find(({card})=>
      card.recipe?.effects.some(e=>e.steps.some(s=>s.action==='summonQuest')))
    const move=opener?{kind:'cast',id:opener.id,to:-1}:plan(observe(g),budget,g.secrets.count(a.enemyHero)>0).steps[0]
    if(!move)step=0
    else if(move.kind==='power')powers[seat]++
    else if(move.kind!=='attack')played[seat].push(g.hand.cards.find(x=>x.id===move.id).card.art)
    assert.ok((move?execute(g,move,board):g.turn())&&settle(g,move),JSON.stringify({turn,move}))
    for(const p of d.players)assert.ok(p.hand.mana>=0&&p.hand.mana<=10&&p.hand.cards.length<=10)
    const ids=[...a.row(0),...a.row(1)]
    assert.ok(a.row(0).length<=7&&a.row(1).length<=7&&new Set(ids).size===ids.length)
  }
  const winner=a.shown[a.ownHero]?d.active.seat:a.shown[a.enemyHero]?d.rival.seat:-1
  return {winner,turns:d.turn,powers,played,seen:seen.map(s=>[...s])}
}

const mode=process.argv[5]??'base'
assert.ok(['base','quest','draw'].includes(mode))
const rounds=Number(process.argv[2]??1),budget=Number(process.argv[3]??96),first=Number(process.argv[4]??0)
assert.ok([rounds,budget,first].every(Number.isSafeInteger)&&first>=0&&rounds>0&&budget>0)
for(let round=first;round<first+rounds;round++){
  for(let i=0;i<decks.length;i++)for(let j=i+1;j<decks.length;j++){
    const seed=100003+round*1009+i*31+j
    const pair=[decks[i],decks[j]],rng=shuffleSource(String(seed))
    if(mode==='quest'&&!pair.some(d=>d.id==='awakening'))continue
    const piles=pair.map(d=>shuffled(d.cards,rng))
    for(let flip=0;flip<2;flip++){
      if(flip){pair.reverse();piles.reverse()}
      const meta={round,seed,budget,mode,decks:pair.map(d=>d.id)}
      try{console.log(JSON.stringify({...meta,...run(pair,piles,seed,budget)}))}
      catch(error){console.error(meta,error);process.exitCode=1}
    }
  }
}
