import {exampleSessions} from './strength-view'
import {fromCalendarDay,toCalendarDay} from '../shared/calendar'
import {homeDay,homeSeries,homeTotal,homeWeek,type HomeSet,type Workouts} from '../modules/workouts'

export type Kind=HomeSet['exercise']
export const names={pushups:'Отжимания',squats:'Приседания'}
export const kinds=Object.keys(names) as Kind[]
const first='0001-01-01'
const floor=toCalendarDay(first)

export function demoExercises(today:string):Workouts {
  const home:HomeSet[]=[]
  for(const exercise of kinds){
    const sample=exercise==='pushups'?[12,8,40,16,36,12,20]:[8,0,24,0,0,0,0]
    sample.forEach((reps,i)=>{
      if(reps) home.push({id:crypto.randomUUID(),exercise,reps,date:fromCalendarDay(toCalendarDay(today)-[0,0,2,4,6,8,15][i]!)})
    })
  }
  return {home,sessions:exampleSessions(today)}
}

function mondayOf(date:string){
  const day=toCalendarDay(date)
  return day-((day+3)%7+7)%7
}
export function weekToDate(data:Workouts,kind:Kind,date:string){
  return homeTotal(data,kind,fromCalendarDay(mondayOf(date)),date)
}

export function stats(data:Workouts,kind:Kind,date:string){
  const monday=mondayOf(date)
  const previous=monday>floor && homeWeek(data,kind,fromCalendarDay(monday-1))!==null
  const start=date.slice(0,8)+'01'
  return {...homeDay(data,kind,date),previous,week:weekToDate(data,kind,date),month:homeTotal(data,kind,start,date)}
}

export function series(data:Workouts,kind:Kind,end:string){
  return homeSeries(data,kind,first,end)
}

export function chartData(points:ReturnType<typeof series>,end:string,scale:number){
  const last=toCalendarDay(end)
  const start=scale===2?points[0]?.date??end:fromCalendarDay(Math.max(floor,last-(scale===0?6:13)))
  const days=last-toCalendarDay(start)+1
  const rows=points.filter(p=>p.date>=start)
  const peak=rows.reduce((n,p)=>Math.max(n,p.reps),1)
  const step=270/days
  const width=Math.max(.85,step*.8)
  const bars=rows.map(p=>({...p,x:315-(last-toCalendarDay(p.date)+.5)*step,height:125*p.reps/peak}))
  const path=bars.map(b=>`M${b.x-width/2} 146v-${b.height}h${width}v${b.height}Z`).join('')
  return {start,days,peak,bars,width,path}
}
