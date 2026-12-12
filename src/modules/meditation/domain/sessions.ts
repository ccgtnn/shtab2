import {z} from 'zod'
import {bounds,localDate,uuid} from '../../../shared/daily'

const session=z.strictObject({
  id:uuid,date:localDate,minutes:z.int().min(1).max(1440),note:z.string().trim().optional(),
}).readonly()
export type Session=z.output<typeof session>
export type Action={kind:'create'|'edit'|'restore',row:Session}|{kind:'remove',id:string}
export function parseMeditation(input:unknown){
  const rows=z.array(session).readonly().parse(input)
  if(new Set(rows.map(row=>row.id)).size!==rows.length)throw RangeError('Повтор UUID медитации.')
  return rows
}
export function applyMeditation(rows:readonly Session[],action:Action,today:string){
  localDate.parse(today)
  const id=uuid.parse(action.kind==='remove'?action.id:action.row.id)
  const existing=rows.find(r=>r.id===id)
  if(action.kind==='edit'||action.kind==='remove'){
    if(!existing)throw RangeError('Сессия не найдена.')
    if(existing.date>today)throw RangeError('Нельзя менять будущие записи.')
  }else if(existing)throw RangeError('Такая сессия уже существует.')
  if(action.kind==='remove')return rows.filter(r=>r.id!==id)
  const row=session.parse(action.row)
  if(row.date>today)throw RangeError('Выберите сегодня или прошедший день.')
  const before=rows.reduce((sum,r)=>r.date===row.date?sum+r.minutes:sum,0)
  const after=before+row.minutes-(existing?.date===row.date?existing.minutes:0)
  if(after>1440&&after>=before)throw RangeError('За день можно записать до 1440 минут. Уменьшите длительность.')
  return existing?rows.map(r=>r.id===id?row:r):[...rows,row]
}
export function sessionsOn(rows:readonly Session[],date:string){
  localDate.parse(date)
  return rows.filter(r=>r.date===date)
}
export function dailyMinutes(rows:readonly Session[]){
  const sums=new Map<string,number>()
  for(const r of rows)sums.set(r.date,(sums.get(r.date)??0)+r.minutes)
  return sums
}
export function summary(rows:readonly Session[],start:string,end:string,today:string){
  bounds(end,start)
  localDate.parse(today)
  const period=rows.filter(r=>r.date>=start&&r.date<=end&&r.date<=today)
  return {days:dailyMinutes(period).size,sessions:period.length,minutes:period.reduce((n,r)=>n+r.minutes,0)}
}
