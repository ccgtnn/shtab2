import {activeAuras} from '../domain/auras.ts'
import type {Match} from './match.ts'

// Isolated fixture. Never attach these effects to a portrait or a saved layout.
export function stateDemo(match:Match){
  match.reset(4,10,7)
  const allies=match.arena.row(0),enemies=match.arena.row(1)
  match.states.grant(allies[0],{freeze:true})
  match.states.grant(allies[1],{cloak:true})
  match.states.grant(enemies[0],{freeze:true})
  match.states.grant(enemies[2],{taunt:true})
  match.states.grant(enemies[4],{cloak:true})
}

export function protectionDemo(match:Match){
  match.reset(4,10,7)
  const allies=match.arena.row(0),enemies=match.arena.row(1)
  match.states.grant(allies[1],{divine:true})
  match.states.grant(enemies[2],{divine:true})
  match.states.grant(enemies[4],{barrier:true})
  match.states.grant(enemies[6],{divine:true,barrier:true})
}

export function poisonDemo(match:Match){
  match.reset(4,10,7)
  const allies=match.arena.row(0),enemies=match.arena.row(1)
  match.states.grant(allies[0],{poison:true,armor:2})
  match.states.grant(allies[2],{poison:true})
  match.states.grant(enemies[0],{armor:4})
  match.states.grant(enemies[1],{armor:2})
  match.states.grant(enemies[2],{divine:true})
  match.states.grant(enemies[3],{poison:true})
  match.states.grant(enemies[4],{barrier:true})
  match.states.grant(match.arena.enemyHero,{armor:3})
}

export function aftermathDemo(match:Match){
  match.reset(4,10,7)
  const allies=match.arena.row(0),enemies=match.arena.row(1)
  match.states.grant(allies[0],{rattle:2})
  match.states.grant(allies[2],{rattle:2,rebirth:true})
  match.states.grant(enemies[0],{rebirth:true})
  match.states.grant(enemies[2],{rattle:2,rebirth:true})
  match.states.grant(enemies[6],{rattle:2})
}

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

export function attackDemo(match:Match){
  match.reset(4,0,7)
  const units=match.deck.filter(card=>card.kind==='creature'&&
    (card.abilities?.charge||card.abilities?.rush||card.abilities?.windfury))
  const shock=match.deck.find(card=>card.kind==='spell'&&card.spell==='silence')
  for(const card of [...units,shock,...match.deck.slice(0,6)])if(card)match.hand.add(card)
  for(const id of match.arena.row(0).slice(0,2))match.states.grant(id,{windfury:true})
}

export function lifeDemo(match:Match){
  match.reset(4,0,7)
  for(const card of match.deck.filter(c=>c.kind==='spell'&&c.spell==='silence').slice(0,2))match.hand.add(card)
  for(const card of match.deck.slice(0,8))match.hand.add(card)
  const {arena,states}=match
  arena.hurtHero(arena.ownHero,13)
  arena.hurtHero(arena.enemyHero,8)
  const [first,second,third]=arena.row(0)
  states.grant(first,{lifesteal:true})
  states.grant(second,{lifesteal:true,taunt:true})
  states.grant(third,{lifesteal:true,rattle:2,rebirth:true,poison:true})
  const enemy=arena.row(1)
  states.grant(enemy[0],{lifesteal:true})
  states.grant(enemy[1],{armor:4})
  states.grant(enemy[3],{divine:true})
  states.grant(enemy[4],{barrier:true})
}

export function powerDemo(match:Match){
  match.reset(4,0,7)
  const source=match.deck.find(c=>c.kind==='creature'&&c.abilities?.spellPower)
  if(source)match.hand.add(source)
  for(const card of match.deck)if(card.kind==='spell')match.hand.add(card)
  for(const id of match.arena.row(0).slice(0,2))match.states.grant(id,{spellPower:1})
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

export const demos={voidDemo,auraDemo,tokenDemo,utilityDemo,cryDemo,powerDemo,lifeDemo,attackDemo,stateDemo,protectionDemo,poisonDemo,aftermathDemo,silenceDemo}
