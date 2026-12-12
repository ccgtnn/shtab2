import {localTime,resolveClock} from '../shared/wall-time'
import type {Countdown} from '../modules/countdowns'

export function demoCountdowns(now:number,zone:string):Countdown[]{
  const year=Number(localTime(now,zone).date.slice(0,4))
  function example(title:string,date:string,time:string,color:Countdown['color']){
    const id=color==='purple'?'aa2f489d-a9c9-46a0-8c02-77b37d0fa968':'ebb09b93-0ce2-4069-92e0-be0aedeedc51'
    const target=resolveClock(date,time,zone)[0]??resolveClock(date,'12:00',zone)[0]!
    return {id,title,zone,target,color,archived:false}
  }
  return [example('Поездка',year+'-12-12','18:30','purple'),example('Новый год',(year+1)+'-01-01','00:00','mint')]
}

const pad=(n:number)=>String(n).padStart(2,'0')
export function fields(target:number,zone:string){
  const {date,minutes}=localTime(target,zone)
  return {date,time:pad(Math.floor(minutes/60))+':'+pad(Math.floor(minutes)%60)}
}

const format=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export function displayDate(date:string){
  return date?format.formatToParts(new Date(date+'T00:00Z')).filter(p=>p.type!=='literal').map(p=>p.value).join(' '):''
}
