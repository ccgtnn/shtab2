import type {Action} from './simulator.ts'

export type Position={
  version:1,rules:string,seed:number,decks:[string,string],moves:(Action|null)[]
}
export type Miss={
  position:Position,turn:number,seat:number,participant:number,game:number,
  actual:string,solution:Action[],steps:string[]
}
export type Review={
  label:string,opponent:string,seed:number,budget:number,limit:number,games:number,
  checked:number,skipped:number,misses:Miss[]
}
