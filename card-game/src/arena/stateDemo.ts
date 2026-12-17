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
  const units=match.deck.filter(card=>card.kind==='creature'&&card.abilities&&!card.abilities.spellPower)
  const shock=match.deck.find(card=>card.kind==='spell'&&card.spell==='silence')
  for(const card of [...units,shock,...match.deck.slice(0,6)])if(card)match.hand.add(card)
  for(const id of match.arena.row(0).slice(0,2))match.states.grant(id,{windfury:true})
}

export function lifeDemo(match:Match){
  match.reset(4,0,7)
  for(const card of match.deck.slice(10,12))match.hand.add(card)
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
  for(const card of match.deck)if(card.kind==='creature'&&card.battlecry)match.hand.add(card)
  const enemy=match.arena.row(1)
  match.states.grant(enemy[0],{divine:true})
  match.states.grant(enemy[2],{rattle:2,rebirth:true})
  match.states.grant(enemy[3],{cloak:true})
  match.states.grant(enemy[4],{armor:1})
  match.states.grant(enemy[5],{barrier:true})
}

export const demos={cryDemo,powerDemo,lifeDemo,attackDemo,stateDemo,protectionDemo,poisonDemo,aftermathDemo,silenceDemo}
