import {eveningAvailable,score,wellbeing,type Wellbeing} from '../modules/wellbeing'

export const indicators=[
  {key:'mood',name:'Настроение',hint:'Эмоциональное состояние'},
  {key:'energy',name:'Энергия',hint:'Уровень сил за день'},
  {key:'physical',name:'Самочувствие',hint:'Общее физическое состояние'},
  {key:'effectiveness',name:'Эффективность',hint:'Продуктивность за день'},
] as const

export function symptomsOf(values:readonly string[]){
  const seen=new Set<string>()
  return values.map(s=>s.trim().replace(/\s+/g,' ')).filter(s=>{
    const key=s.toLowerCase().replaceAll('ё','е')
    if(!key||seen.has(key))return false
    seen.add(key)
    return true
  })
}

export type EntryAction=
  | {kind:'remove',id:string}
  | {kind:'restore',row:Wellbeing}
  | {kind:'save',row:Wellbeing,convert:boolean}

export function applyEntry(rows:readonly Wellbeing[],action:EntryAction,today:string,time:string){
  if(action.kind==='remove')return wellbeing.remove(rows,action.id)
  const row=action.row
  if(row.date>today)throw new RangeError('Будущая дата недоступна.')
  if(action.kind==='restore')return wellbeing.restore(rows,row)
  const old=wellbeing.on(rows,row.date)
  if(old && old.id!==row.id)throw new RangeError('Дата уже занята.')
  if(rows.some(r=>r.id===row.id && r.date!==row.date))throw new RangeError('Дата записи изменилась.')
  if(row.kind==='overall'){
    if(old?.kind!=='overall'||old.rating!==row.rating)throw new RangeError('Общая оценка доступна только для чтения.')
  }else{
    if(old?.kind==='overall' && (!action.convert || score(row)===null))
      throw new RangeError('Подтвердите замену и заполните хотя бы один показатель.')
    if(!eveningAvailable(row.date,today,time)&&indicators.some(({key})=>
      (row[key]??null)!==(old?.kind==='metrics'?old[key]??null:null)))
      throw new RangeError('Оценки откроются в 19:00.')
  }
  const clean={...row,symptoms:symptomsOf(row.symptoms??[])}
  return old?wellbeing.edit(rows,old.id,clean):wellbeing.create(rows,clean)
}
