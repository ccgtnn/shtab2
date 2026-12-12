import {z} from 'zod'
import {bounds,daily,localDate,mean,series,uuid} from '../../../shared/daily'

const entry=z.strictObject({date:localDate,id:uuid,score:z.int().min(0).max(100)}).readonly()
export type Entry=z.output<typeof entry>
export type Action={kind:'save'|'restore',row:Entry}|{kind:'remove',id:string}
const records=daily<Entry>(value=>entry.parse(value))
export const entryOn=records.on
export function parseOcd(input:unknown){
  const rows=z.array(entry).readonly().parse(input)
  if(new Set(rows.map(r=>r.date)).size!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)
    throw RangeError('Повтор даты или UUID оценки ОКР.')
  return rows
}
export function applyOcd(rows:readonly Entry[],action:Action,today:string){
  localDate.parse(today)
  if(action.kind==='remove'){
    const id=uuid.parse(action.id)
    if(rows.some(r=>r.id===id&&r.date>today))throw RangeError('Будущая дата.')
    return records.remove(rows,id)
  }
  const row=entry.parse(action.row)
  if(row.date>today)throw RangeError('Выберите сегодня или прошедший день.')
  if(action.kind==='restore')return records.restore(rows,row)
  const current=entryOn(rows,row.date)
  if(!current)return records.create(rows,row)
  if(row.id!==current.id&&rows.some(r=>r.id===row.id))throw RangeError('UUID занят другой датой.')
  return records.edit(rows,current.id,{...row,id:current.id})
}
export function scoreOn(rows:readonly Entry[],date:string){
  return entryOn(rows,date)?.score??null
}
export function trend(rows:readonly Entry[],start:string,end:string,today:string){
  localDate.parse(today)
  return series(rows,end,start,row=>({score:row?.score??null})).days.map(({date,score})=>
    ({date,score:date>today?null:score,future:date>today}))
}
export function statistics(rows:readonly Entry[],start:string,end:string,today:string){
  bounds(end,start)
  localDate.parse(today)
  const values=rows.filter(r=>r.date>=start&&r.date<=end&&r.date<=today).map(r=>r.score)
  return {count:values.length,average:mean(values),
    min:values.length?values.reduce((a,b)=>Math.min(a,b)):null,
    max:values.length?values.reduce((a,b)=>Math.max(a,b)):null}
}
