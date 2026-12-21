import {Match} from '../arena/match.ts'
import {catalog} from '../arena/catalog.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {playDecks,shuffleSource} from '../release/duelDecks.ts'
import {actions,execute,layout,settle,type Action} from '../ai/simulator.ts'

// Private replay data. A planner receives only observe(match), never this record.
// Bump rules when presets, random effects or automatic choices change.
const rules='VB-0.15.0'
export const maxTurns=120,maxCommands=41
const pool=discoveryCatalog({})
const presets=new Map(playDecks(pool).map(d=>[d.id,d]))
export type Position={
  version:1,rules:string,seed:number,decks:[string,string],moves:(Action|null)[]
}
export function recording(seed:number,first:string,second:string):Position{
  return {version:1,rules,seed,decks:[first,second],moves:[]}
}

// Index zero is the opening. Index n is immediately before decision n (zero-based).
export function positionAt(record:Position,index:number):Position{
  if(!Number.isInteger(index)||index<0||index>record.moves.length)throw Error('Нет такого шага повтора')
  return {...record,decks:[...record.decks],moves:record.moves.slice(0,index).map(m=>m&&{...m})}
}

function opening(p:Position){
  if(p.version!==1||p.rules!==rules)throw Error('Несовместимая версия позиции')
  if(!Number.isSafeInteger(p.seed)||p.seed<1||p.seed>0xffffffff||
    !Array.isArray(p.decks)||p.decks.length!==2||!Array.isArray(p.moves)||p.moves.length>maxTurns*maxCommands)
    throw Error('Некорректная запись партии')
  const first=presets.get(p.decks[0]),second=presets.get(p.decks[1])
  if(!first||!second)throw Error('Неизвестная колода')
  const g=new Match(catalog(),100,pool)
  g.random=shuffleSource(String(p.seed+21827))!
  g.startDuel(first.cards,second.cards,shuffleSource(String(p.seed)),[first.faction,second.faction])
  if(!settle(g))throw Error('Ошибка начала партии')
  return g
}

// Resolve untrusted input against the legal actions of the current state.
function same(a:Action,b:Record<string,unknown>){
  return b&&Object.keys(a).length===Object.keys(b).length&&
    Object.entries(a).every(([key,value])=>Object.hasOwn(b,key)&&b[key]===value)
}
export function advance(g:Match,move:Action|null){
  if(g.arena.closed)throw Error('Партия уже завершена')
  const board=layout(g)
  const ok=move===null?g.turn():actions(g).some(a=>same(a,move))&&execute(g,move,board)
  if(!ok||!settle(g,move??undefined))throw Error('Недопустимое действие в записи')
}
export function restore(p:Position){
  const g=opening(p)
  let count=0
  for(const move of p.moves){
    if(g.duel!.turn>maxTurns||++count>maxCommands)throw Error('Превышен лимит действий')
    advance(g,move)
    if(move===null)count=0
  }
  return g
}
