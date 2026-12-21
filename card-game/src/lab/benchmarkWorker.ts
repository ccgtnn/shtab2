import {challenges} from './challenges.ts'
import {attempt,checkSolution} from './puzzles.ts'

self.onmessage=({data})=>{
  const budget=data.budget===512?512:96
  const mode=data.mode==='battle'?'battle':'objective'
  for(const puzzle of challenges){
    const {moves}=attempt(puzzle,budget,mode)
    const solved=checkSolution(puzzle,moves)
    self.postMessage({solved,count:moves.length})
  }
}
