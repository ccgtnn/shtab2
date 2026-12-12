import {z} from 'zod'
import {uuid} from '../../../shared/daily'
import {localTime} from '../../../shared/wall-time'

export const palette={purple:'#c6b8ff',mint:'#85dfca'}
const eventSchema=z.strictObject({
  id:uuid,title:z.string().trim().min(1).max(200),color:z.enum(['purple','mint']),
  target:z.int(),zone:z.string().regex(/^[A-Za-z]/),archived:z.boolean(),
}).refine(({target,zone})=>{
  try{return Number.isInteger(localTime(target,zone).minutes) && target%1000===0}
  catch{return false}
})
export const countdownSchema=z.array(eventSchema).refine(rows=>new Set(rows.map(e=>e.id)).size===rows.length)
export type Countdown=z.infer<typeof eventSchema>
export type Command={kind:'create'|'edit',event:Countdown}|{kind:'delete'|'restore'|'archive',id:string}

export function applyCountdown(rows:Countdown[],action:Command){
  const id='event' in action?action.event.id:action.id
  const current=rows.find(e=>e.id===id)
  if(action.kind==='create'){
    if(current)throw new RangeError('Таймер уже существует')
    return [...rows,eventSchema.parse(action.event)]
  }
  if(!current)throw new RangeError('Таймер не найден')
  if(action.kind==='delete')return rows.filter(e=>e.id!==id)
  const next=action.kind==='edit'
    ? eventSchema.parse({...action.event,zone:current.zone,archived:current.archived})
    : {...current,archived:action.kind==='archive'}
  return rows.map(e=>e.id===id?next:e)
}

export function activeEvents(rows:Countdown[]){
  return rows.filter(e=>!e.archived).sort((a,b)=>a.target-b.target)
}

export function remaining(target:number,now:number){
  const seconds=Math.max(0,Math.ceil((target-now)/1000))
  return [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
}
