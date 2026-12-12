import { z } from 'zod'

const uuid = z.guid().toLowerCase()
const title = z.string().trim().min(1)
const date = z.iso.date()
const unique = (ids:string[])=>new Set(ids).size===ids.length
const links = z.array(uuid).refine(unique)
const stage = z.strictObject({
  id:uuid, title, weight:z.int().min(1).max(3), completedOn:date.nullable(),
})
const goal = z.strictObject({
  id:uuid, title, description:z.string().trim(), createdOn:date, due:date.nullable(),
  completedOn:date.nullable(), archivedOn:date.nullable(), stages:z.array(stage), tasks:links, habits:links,
}).refine(g=>[g.completedOn,g.archivedOn,...g.stages.map(s=>s.completedOn)]
  .every(d=>!d || d>=g.createdOn))
export const goalsSchema = z.array(goal).refine(goals=>unique(
  goals.flatMap(g=>[g.id,...g.stages.map(s=>s.id)]),
))
export type Goal = z.infer<typeof goal>
export type Stage = z.infer<typeof stage>
export type GoalAction = {id:string} & (
  | {kind:'create'|'edit',title:string,description?:string,due:string|null}
  | {kind:'finish'|'reopen'|'archive'|'restore'}
  | {kind:'add'|'stage',stage:string,title:string,weight?:number}
  | {kind:'mark',stage:string,done:boolean}
  | {kind:'move',stage:string,by:1|-1}
  | {kind:'remove',stage:string}
  | {kind:'link',target:'tasks'|'habits',object:string,linked:boolean}
)

export function goalProgress(g:Goal) {
  let total=0, earned=0, done=0
  for(const s of g.stages) {
    total+=s.weight
    if(s.completedOn) { earned+=s.weight; done++ }
  }
  return {done,percent:total ? earned/total*100 : null}
}

export function goalState(g:Goal,today:string) {
  if(g.archivedOn) return 'archived'
  if(g.completedOn) return 'completed'
  return g.due && g.due<today ? 'overdue' : 'active'
}

export function applyGoal(source:readonly Goal[], a:GoalAction, today:string):Goal[] {
  const goals=goalsSchema.parse(source)
  const g=goals.find(item=>item.id===a.id)
  if(a.kind==='create') {
    goals.push({id:a.id,title:a.title,description:a.description??'',createdOn:today,due:a.due,
      completedOn:null,archivedOn:null,stages:[],tasks:[],habits:[]})
  } else {
    if(!g) throw new RangeError('Цель не найдена.')
    if(g.archivedOn && a.kind!=='restore') throw new RangeError('Сначала восстановите цель.')
    const index='stage' in a ? g.stages.findIndex(s=>s.id===a.stage) : -1
    if('stage' in a && a.kind!=='add' && index<0) throw new RangeError('Этап не найден.')
    const s=g.stages[index]!
    switch(a.kind) {
      case 'edit':
        g.title=a.title
        g.description=a.description??g.description
        g.due=a.due
        break
      case 'finish': g.completedOn??=today; break
      case 'reopen': g.completedOn=null; break
      case 'archive': g.archivedOn=today; break
      case 'restore': g.archivedOn=null; break
      case 'add':
        g.stages.push({id:a.stage,title:a.title,weight:a.weight??1,completedOn:null})
        break
      case 'stage':
        s.title=a.title
        s.weight=a.weight??s.weight
        break
      case 'mark': s.completedOn=a.done ? s.completedOn??today : null; break
      case 'remove': g.stages.splice(index,1); break
      case 'move':
        if(g.stages[index+a.by]) {
          g.stages.splice(index,1)
          g.stages.splice(index+a.by,0,s)
        }
        break
      case 'link': {
        const ids=new Set(g[a.target])
        if(a.linked) ids.add(a.object)
        else ids.delete(a.object)
        g[a.target]=[...ids]
      }
    }
  }
  const result=goalsSchema.safeParse(goals)
  if(!result.success) throw new RangeError('Проверьте название, дату, вес и идентификаторы.')
  return result.data
}
