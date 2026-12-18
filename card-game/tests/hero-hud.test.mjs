import test from 'node:test'
import assert from 'node:assert/strict'
import {board,read} from '../src/arena/layout.ts'
import {heroFace,manaBox} from '../src/arena/heroHud.ts'
import {releaseDecks} from '../src/release/duelDecks.ts'
import {discoveryCatalog} from '../src/arena/discovery.ts'
import {Match} from '../src/arena/match.ts'
import {catalog} from '../src/arena/catalog.ts'

test('portrait follows deck faction for both seats, mirrors and handoffs',()=>{
  const decks=releaseDecks(discoveryCatalog({}))
  const g=new Match(catalog())
  for(const a of decks)for(const b of decks){
    g.startDuel(a.cards,b.cards)
    const faces=()=>[heroFace(g.duel.active,0),heroFace(g.duel.rival,1)]
    const pair=faces()
    assert.equal(pair[0]===pair[1],a.faction===b.faction)
    if(a.faction==='legions')assert.match(pair[0],/^warrior/)
    assert.ok(g.turn())
    assert.deepEqual(faces(),pair.reverse())
  }
})
test('mana stays inside the viewport, clear of hero, with room for ten crystals',()=>{
  for(const [w,h] of [[320,640],[390,844],[480,960],[1024,768],[1366,768],[1898,942]]){
    for(const kind of ['A','B','C']){
      const b=board(w,h,{...read(null,w<h?'phone':'desktop'),kind})
      for(const side of b.sides){
        const {x,y,width,height}=manaBox(b,side)
        assert.ok(x>=width/2&&x+width/2<=w&&y>=height/2&&y+height/2<=h)
        assert.ok(Math.abs(x-side.x)>width/2+b.hero)
        assert.ok(width>=70)
      }
    }
  }
})
