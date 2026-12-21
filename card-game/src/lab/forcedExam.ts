import {plan} from '../ai/tactics.ts'
import {cases} from './forcedCases.ts'
import {verifyWin} from './forcedJudge.ts'

export function* forcedExam(budget:96|512){
  for(const s of cases){
    let peak=0
    const result=verifyWin(s,view=>{
      const line=plan(view,budget,view.secrets.count(view.arena.enemyHero)>0)
      peak=Math.max(peak,line.visited)
      return line.steps[0]
    })
    yield {...result,title:s.title,group:s.group,note:s.note,peak}
  }
}
export type ForcedResult=ReturnType<typeof forcedExam> extends Generator<infer R>?R:never
