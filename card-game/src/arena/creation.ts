import {selectFallen} from '../domain/effects/graveyard.ts'
import {tokenCard,type Creation} from '../domain/effects/creation.ts'
import type {Creature} from '../domain/cards.ts'
import type {Match} from './match.ts'
import {printedCreature} from './handEffects.ts'

type Placement=Pick<Match,'arena'|'states'|'justSummoned'>
export function placeCreated(g:Placement,card:Creature,ally:boolean,after?:number){
  const {arena,states}=g
  const id=after===undefined?arena.insert(card,arena.row(0).length):arena.spawnAfter(after,card)
  if(id===undefined)return
  if(card.abilities)states.grant(id,card.abilities)
  if(ally)g.justSummoned.add(id)
  return id
}

export function fallenCopy(g:Pick<Match,'arena'|'graveyard'|'random'>,s:Extract<Creation,{grave:unknown}>,ally:boolean){
  const card=selectFallen(g.graveyard,ally?g.arena.ownHero:g.arena.enemyHero,s.grave,g.random)
  if(card)return {...card,...s.stats}
}

function definition(g:Match,s:Creation,ally:boolean,to?:number):Creature|undefined{
  const a=g.arena
  if(s.target==='chosenUnit'){
    if(to===undefined||!a.shown[to]||a.hero(to))return
    return {...printedCreature(a,to),...s.stats}
  }
  if('grave' in s)return fallenCopy(g,s,ally)
  if('deck' in s)return
  const grant=s.grant
  if(!grant)return tokenCard(s.token)
  const hero=(grant.side==='ally')===ally?a.ownHero:a.enemyHero
  const ok=grant.op==='max'?a.shown[hero]<=grant.hp:a.shown[hero]>=grant.hp
  return tokenCard(s.token,ok?grant.keyword:undefined)
}

// No hand payment, no enter event. Only the new instance receives its printed abilities.
export function createUnits(g:Match,s:Creation,ally=true,after?:number,to?:number){
  if('deck' in s){
    if(fromDeck(g,s.amount,ally).length)g.rowChanged()
    return after
  }
  const card=definition(g,s,ally,to)
  if(!card){
    if('grave' in s)g.history.step('Кладбище · нет подходящих существ')
    return after
  }
  let count=0
  const hand=ally?g.hand:g.opposingHand
  for(;count<s.amount;count++){
    const copy={...card}
    if(s.zone==='hand'){
      if(!hand.add(copy))break
    }else{
      const id=placeCreated(g,copy,ally,after)
      if(id===undefined)break
      g.entrances.set(id,0)
      after=id
    }
  }
  if(count&&s.zone==='board')g.rowChanged()
  const board=s.zone==='board'
  g.history.step((board?'Призыв':'В руку')+' · '+card.name+' ×'+count+
    (count<s.amount?(board?' · ряд заполнен':' · рука заполнена'):''))
  return after
}

type DeckContext=Placement&Pick<Match,'player'|'duel'|'history'|'onDeckArrival'>
export function fromDeck(g:DeckContext,amount:number,ally:boolean,limit=amount){
  const player=ally?g.player:g.duel?.rival
  const placed:number[]=[]
  const side=ally?0:1
  const owner=ally?g.arena.ownHero:g.arena.enemyHero
  for(let i=0;i<amount;i++){
    const card=player?.takeCreature()
    if(!card){g.history.step('Призыв · в колоде нет существ');break}
    const id=i<limit?g.arena.placeRight(side,card):undefined
    if(id!==undefined){
      if(card.abilities)g.states.grant(id,card.abilities)
      if(ally)g.justSummoned.add(id)
      placed.push(id)
    }
    g.history.step(card.name+(id===undefined?' · сгорает, ряд заполнен':' · призыв из колоды'))
    g.onDeckArrival?.(card,owner,id)
  }
  return placed
}
