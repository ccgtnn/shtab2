import {activeAuras} from '../src/domain/auras.ts'
import type {Match} from '../src/arena/match.ts'

export function silenceDemo(match:Match){
  match.reset(4,0,7)
  const copies=match.deck.filter(card=>card.kind==='spell'&&card.spell==='silence')
  for(const card of [...copies,...match.deck.filter(card=>!copies.includes(card)).slice(0,6)])match.hand.add(card)
  const allies=match.arena.row(0),enemies=match.arena.row(1)
  match.states.grant(allies[0],{freeze:true,armor:1})
  match.states.grant(allies[2],{cloak:true})
  match.states.grant(enemies[0],{divine:true})
  match.states.grant(enemies[1],{poison:true,armor:2})
  match.states.grant(enemies[2],{taunt:true})
  match.states.grant(enemies[3],{barrier:true})
  match.states.grant(enemies[4],{cloak:true})
  match.states.grant(enemies[5],{rattle:2,rebirth:true})
  match.states.grant(enemies[6],{rattle:2,rebirth:true})
}

export function cryDemo(match:Match){
  match.reset(4,0,7)
  match.hand.setMana(8)
  for(const card of match.deck)if(card.kind==='creature'&&(card.battlecry?.kind==='freeze'||card.battlecry?.kind==='frostWave'))match.hand.add(card)
  const enemy=match.arena.row(1)
  match.states.grant(enemy[0],{divine:true})
  match.states.grant(enemy[2],{rattle:2,rebirth:true})
  match.states.grant(enemy[3],{cloak:true})
  match.states.grant(enemy[4],{armor:1})
  match.states.grant(enemy[5],{barrier:true})
}

export function utilityDemo(match:Match){
  match.reset(4,0,6)
  match.hand.setMana(8)
  for(const card of match.deck)if(card.kind==='creature'&&card.battlecry&&
    ['heal','boost','destroy'].includes(card.battlecry.kind))match.hand.add(card)
  const {arena,states}=match
  arena.hurtHero(arena.ownHero,6)
  arena.hurt(arena.row(0)[1],2)
  const giant=arena.row(1)[1]
  states.boost(giant,2)
  states.grant(giant,{divine:true,armor:3,rattle:2,rebirth:true})
}

export function tokenDemo(match:Match){
  match.reset(3,0,6)
  match.hand.setMana(10)
  const units=match.deck.filter(c=>c.kind==='creature'&&c.abilities?.rattle)
  for(const card of units)match.hand.add(card)
  for(const kind of ['tempest','silence']){
    const card=match.deck.find(c=>c.kind==='spell'&&c.spell===kind)
    if(card)match.hand.add(card)
  }
  const enemy=match.arena.row(1)
  for(const [id,key] of [[2,'harvestGolem'],[enemy[2],'riftPredator'],[enemy[4],'gateSentinel']] as const){
    const card=units.find(c=>c.cardId===key)
    if(card?.kind==='creature'&&card.abilities)match.states.grant(id,card.abilities)
  }
  match.arena.hurt(enemy[4],1)
}

export function auraDemo(match:Match){
  match.reset(2,0,5)
  match.hand.setMana(10)
  const {arena,states,deck}=match
  const sources=deck.filter(c=>c.kind==='creature'&&activeAuras(c.abilities??{}).some(a=>['neighbors','otherBeasts','beastCharge'].includes(a.kind)))
  for(const card of sources)match.hand.add(card)
  for(const card of deck.filter(c=>c.kind==='spell'&&c.spell==='silence').slice(0,2))match.hand.add(card)
  const source=sources.find(c=>c.kind==='creature'&&activeAuras(c.abilities??{}).some(a=>a.kind==='neighbors'))
  if(source?.kind==='creature'&&source.abilities){
    const id=arena.insert(source,1,true)
    if(id!==undefined)states.grant(id,source.abilities)
  }
  const beast=deck.find(c=>c.cardId==='riftPredator')
  if(beast?.kind==='creature'&&beast.abilities){
    const id=arena.insert(beast,3,true)
    if(id!==undefined)states.grant(id,beast.abilities)
  }
}

export function voidDemo(match:Match){
  match.reset(0,0,5)
  match.hand.setMana(10)
  const {arena,states,deck}=match
  for(const card of deck){
    if(card.kind!=='creature'||!(card.tribe==='void'||activeAuras(card.abilities??{}).some(a=>a.kind==='discount')))continue
    const id=arena.insert(card,arena.row(0).length,true)
    if(id!==undefined&&card.abilities)states.grant(id,card.abilities)
    if(card.abilities?.taunt)match.hand.add(card)
  }
  for(const kind of ['bolt','tempest','silence','silence']){
    const card=deck.find(c=>c.kind==='spell'&&c.spell===kind&&!match.hand.cards.some(item=>item.card===c))
    if(card)match.hand.add(card)
  }
  states.grant(arena.row(1)[2],{rattle:2})
}
