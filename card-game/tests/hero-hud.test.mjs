import test from 'node:test'
import assert from 'node:assert/strict'
import {board,read} from '../src/arena/layout.ts'
import {heroFace,manaBox,rivalCards,heroSlot,deckPoint} from '../src/arena/heroHud.ts'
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

test('rival backs fit above the hero including rotated corners',()=>{
  for(const [w,h] of [[320,568],[390,844],[844,390],[1024,768],[1366,768],[1920,1080]]){
    for(const kind of ['A','B','C'])for(let n=0;n<=10;n++){
      const b=board(w,h,{...read(null,w<h?'phone':'desktop'),kind})
      const cards=rivalCards(b,n)
      assert.equal(cards.length,n)
      for(const {x,y,width,angle} of cards){
        const dy=width*(.7*Math.cos(angle)+.5*Math.abs(Math.sin(angle)))
        assert.ok(y-dy>=1&&y+dy<=b.sides[0].y-b.hero-1)
        assert.ok(x>width&&x<w-width)
      }
    }
  }
})

test('hero icons leave space for the portrait, deck and mana on both sides',()=>{
  for(const [w,h] of [[320,640],[390,844],[1366,768],[1920,1080]]){
    const b=board(w,h,read(null,w<h?'phone':'desktop'))
    for(const s of b.sides){
      const weapon=heroSlot(b,s,'weapon'),power=heroSlot(b,s,'power')
      const mana=manaBox(b,s),deck=deckPoint(b,s)
      assert.equal(weapon.r,power.r)
      assert.ok(power.r>=b.hero*.59)
      assert.ok(s.x-b.hero-weapon.x-weapon.r>=b.hero*.17)
      assert.ok(power.x-power.r-s.x-b.hero>=b.hero*.17)
      assert.ok(power.x+power.r+3<mana.x-mana.width/2)
      if(b.phone)assert.ok(weapon.x-weapon.r>deck.x+deck.width*.6)
    }
  }
})
