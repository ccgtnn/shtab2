import {challenges} from './challenges.ts'
import {attempt,checkSolution} from './puzzles.ts'

self.onmessage=({data})=>{
  const budget=data===512?512:96
  for(const puzzle of challenges){
    const {moves}=attempt(puzzle,budget)
    const solved=checkSolution(puzzle,moves)
    self.postMessage({solved,count:moves.length})
  }
}
