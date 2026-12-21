import {achieved,type Objective} from '../ai/objectives.ts'
import {observe,type Action} from '../ai/simulator.ts'
import {plan} from '../ai/tactics.ts'
import {advance,maxCommands,positionAt,restore,type Position} from './positions.ts'

export type Puzzle={position:Position,goal:Objective,set:'training'|'exam'}
export type Challenge=Puzzle & {id:string,title:string,level:string,hint:string}

function start(p:Puzzle){
  if(!['win','clear'].includes(p.goal)||!['training','exam'].includes(p.set))
    throw Error('Неизвестная цель или набор')
  const g=restore(p.position),a=g.arena
  if(a.closed||p.goal==='clear'&&!a.row(1).length)throw Error('Нужна нерешённая позиция')
  const solved=()=>achieved(g,p.goal)
  return {g,solved}
}

export function fromReplay(record:Position,index:number,goal:Puzzle['goal'],set:Puzzle['set']):Puzzle{
  const puzzle={position:positionAt(record,index),goal,set}
  start(puzzle)
  return puzzle
}

// Keep all steps of the same deal together, even when goals differ.
export function trainingSet(puzzles:readonly Puzzle[]){
  const key=({position:p}:Puzzle)=>JSON.stringify([p.rules,p.seed,...p.decks])
  const exams=new Set(puzzles.filter(p=>p.set==='exam').map(key))
  const training=puzzles.filter(p=>p.set==='training')
  if(training.some(p=>exams.has(key(p))))throw Error('Экзаменационная раздача попала в обучение')
  return training
}

export function beginPuzzle(p:Puzzle){
  const {g,solved}=start(p)
  let count=0,finished=false
  const done=()=>finished||solved()||g.arena.closed||count>=maxCommands
  function play(move:Action){
    if(!move||done())throw Error('Лишнее действие или смена хода')
    advance(g,move)
    count++
  }
  return {g,solved,done,play,finish(){finished=true},get count(){return count}}
}

// Accept any valid solution within this turn. Do not compare with a recorded answer.
export function checkSolution(p:Puzzle,moves:readonly Action[]){
  const run=beginPuzzle(p)
  if(!Array.isArray(moves)||moves.length>maxCommands)throw Error('Некорректное решение')
  for(const move of moves)run.play(move)
  return run.solved()
}

// A failed attempt is not proof of impossibility. Replan after every real outcome.
export function attempt(p:Puzzle,budget=96,mode:'objective'|'battle'='objective'){
  if(!Number.isSafeInteger(budget)||budget<1||budget>4096)throw Error('Некорректный бюджет поиска')
  const {g,solved}=start(p)
  const moves:Action[]=[]
  while(!solved()&&!g.arena.closed&&moves.length<maxCommands){
    const next=plan(observe(g),budget,g.secrets.count(g.arena.enemyHero)>0,undefined,mode==='battle'?undefined:p.goal).steps[0]
    if(!next)break
    advance(g,next)
    moves.push(next)
  }
  return {solved:solved(),moves}
}
