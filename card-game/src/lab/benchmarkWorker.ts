import {challenges} from './challenges.ts'
import {attempt,checkSolution} from './puzzles.ts'

self.onmessage=()=>{
  for(const puzzle of challenges){
    const {moves}=attempt(puzzle)
    const solved=checkSolution(puzzle,moves)
    self.postMessage({solved,count:moves.length})
  }
}
