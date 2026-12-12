import {fromCalendarDay,toCalendarDay} from '../shared/calendar'
import {history,trainingDates,type Session,type Workouts} from '../modules/workouts'

export const start='0001-01-01'
export type Exercise=Session['exercises'][number]
export type DraftRow={exerciseId:string,name:string,weight:string|null,sets:{id:string,reps:number|string}[]}
export type Draft={id:string,date:string,exercises:DraftRow[]}
export const id=():string=>crypto.randomUUID()

export function grams(text:string){
  const match=/^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim())
  const value=match?Number(match[1]+(match[2]??'').padEnd(2,'0')+'0'):0
  if(value<10||value>1000000)throw Error('Укажите вес от 0,01 до 1000 кг с точностью до сотых.')
  return value
}
export function kg(value:number){
  const decimal=String(value%1000).padStart(3,'0').replace(/0+$/,'')
  return Math.floor(value/1000)+(decimal?','+decimal:'')
}
export function result(e:Exercise){
  return (e.grams===null?'':kg(e.grams)+' кг · ')+e.sets.map(s=>s.reps).join(' / ')
}
export type Identity=Pick<Exercise,'exerciseId'|'name'>&{weighted:boolean}
export function catalog(data:Workouts){
  const map=new Map<string,Identity>()
  for(const session of history(data,start,'9999-12-31')){
    for(const {exerciseId,name,grams} of session.exercises)
      if(!map.has(exerciseId))map.set(exerciseId,{exerciseId,name,weighted:grams!==null})
  }
  return map
}
export function previousResults(data:Workouts,date:string){
  const map=new Map<string,{date:string,row:Exercise}>()
  for(const session of history(data,start,date)){
    if(session.date===date)continue
    for(const row of session.exercises)
      if(!map.has(row.exerciseId))map.set(row.exerciseId,{date:session.date,row})
  }
  return map
}
export function draft(session:Session):Draft {
  return {id:session.id,date:session.date,exercises:session.exercises.map(e=>({
    exerciseId:e.exerciseId,name:e.name,weight:e.grams===null?null:kg(e.grams),sets:e.sets.map(s=>({...s})),
  }))}
}
export function finish(input:Draft):Session {
  if(!input.exercises.length)throw Error('Добавьте упражнение.')
  return {...input,exercises:input.exercises.map(e=>{
    const name=e.name.trim()
    if(!name||!e.sets.length)throw Error('Укажите название и добавьте хотя бы один подход.')
    const sets=e.sets.map(s=>{
      const reps=Number(s.reps)
      if(!/^\d{1,3}$/.test(String(s.reps))||reps<1)throw Error(name+' · Укажите от 1 до 999 повторений.')
      return {id:s.id,reps}
    })
    return {exerciseId:e.exerciseId,name,grams:e.weight===null?null:grams(e.weight),sets}
  })}
}
export function strip(data:Workouts,end:string){
  const last=toCalendarDay(end)
  const first=Math.max(toCalendarDay(start),last-6)
  const dates=new Set(trainingDates(data,fromCalendarDay(first),end))
  return Array.from({length:last-first+1},(_,i)=>{
    const date=fromCalendarDay(first+i)
    return {date,done:dates.has(date)}
  })
}

export function exampleSessions(today:string):Session[]{
  const press=id(),curl=id(),pull=id()
  return [0,2,5,9,14,18].map((offset,i)=>{
    const sets=(n:number)=>[n,n,n-1,n-2].map(reps=>({id:id(),reps}))
    return {id:id(),date:fromCalendarDay(toCalendarDay(today)-offset),exercises:[
      {exerciseId:press,name:'Жим стоя',grams:[15000,13500,13000,13000,11500,10000][i]!,sets:sets(8)},
      {exerciseId:curl,name:'Сгибания на бицепс',grams:13000,sets:sets(7)},
      {exerciseId:pull,name:'Подтягивания',grams:null,sets:sets(10-i)},
      ...(i===1?[{exerciseId:id(),name:'Тяга гантели',grams:18500,sets:sets(9)}]:[]),
    ]}
  })
}
