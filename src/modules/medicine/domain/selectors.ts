import {bounds,localDate,uuid} from '../../../shared/daily'
import {fromCalendarDay,toCalendarDay} from '../../../shared/calendar'
import {
  resolveIntake,scheduleOn,signature,versionOn,weekdayOf,
  type Medicine,type MedicineData,type MedicineVersion,
} from './model'

function select(data:MedicineData,id?:string){
  if(id===undefined)return data.medicines
  const key=uuid.parse(id)
  const medicine=data.medicines.find(m=>m.id===key)
  if(!medicine)throw new RangeError('Лекарство не найдено.')
  return [medicine]
}

export function getCourses(data:MedicineData,date:string){
  localDate.parse(date)
  const active:Medicine[]=[],archived:Medicine[]=[],finished:Medicine[]=[],upcoming:Medicine[]=[]
  for(const m of data.medicines){
    if(m.archivedOn && m.archivedOn<date)archived.push(m)
    else if(m.startsOn>date)upcoming.push(m)
    else if(m.endsOn && m.endsOn<date)finished.push(m)
    else active.push(m)
  }
  return {active,archived,finished,upcoming}
}

export function getMedicineVersion(data:MedicineData,id:string,date:string){
  localDate.parse(date)
  return versionOn(select(data,uuid.parse(id))[0]!,date)??null
}

export function getIntakes(data:MedicineData,date:string,id?:string){
  localDate.parse(date)
  const marks=new Set(data.marks.filter(m=>m.date===date).map(signature))
  return select(data,id).flatMap(m=>{
    const v=scheduleOn(m,date)
    if(!v)return []
    return v.slots.map(slot=>{
      const key={medicineId:m.id,slotId:slot.id,date}
      return {...key,name:v.name,dosage:v.dosage,time:slot.time,taken:marks.has(signature(key))}
    })
  }).sort((a,b)=>a.time.localeCompare(b.time))
}

function period(data:MedicineData,start:string,end:string,today:string,id?:string){
  bounds(end,start)
  localDate.parse(today)
  const last=end<today?end:today
  const medicines=select(data,id)
  const marks=data.marks.filter(m=>m.date>=start && m.date<=last &&
    (id===undefined || m.medicineId===medicines[0]!.id))
  return {medicines,marks,first:toCalendarDay(start),last:toCalendarDay(last)}
}

export function getIntakeHistory(data:MedicineData,start:string,end:string,today:string,id?:string){
  const {medicines,marks}=period(data,start,end,today,id)
  const byId=new Map(medicines.map(m=>[m.id,m]))
  return marks.map(m=>resolveIntake(byId.get(m.medicineId),m))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time))
}

export function getMedicineDays(data:MedicineData,start:string,end:string,today:string,id?:string){
  const {medicines,marks,first,last}=period(data,start,end,today,id)
  const counts=new Map<string,number>()
  for(const mark of marks)counts.set(mark.date,(counts.get(mark.date)??0)+1)
  const days=[]
  for(let day=first;day<=last;day++){
    const date=fromCalendarDay(day)
    const planned=medicines.reduce((n,m)=>n+(scheduleOn(m,date)?.slots.length??0),0)
    days.push({date,planned,taken:counts.get(date)??0})
  }
  return days
}

// Count whole weeks and the trailing partial week without expanding a course.
function scheduledDays(version:MedicineVersion,first:number,last:number){
  const length=last-first+1
  if(length<=0)return 0
  if(!version.weekdays)return length
  const weekday=weekdayOf(first)
  const remainder=version.weekdays.filter(d=>(d-weekday+7)%7<length%7).length
  return Math.floor(length/7)*version.weekdays.length+remainder
}

export function getMedicineTotals(data:MedicineData,start:string,end:string,today:string,id?:string){
  const {medicines,marks,first,last}=period(data,start,end,today,id)
  let planned=0
  for(const m of medicines){
    const stop=Math.min(last,m.endsOn?toCalendarDay(m.endsOn):last,m.archivedOn?toCalendarDay(m.archivedOn):last)
    for(const [i,v] of m.versions.entries()){
      const next=m.versions[i+1]
      const from=Math.max(first,toCalendarDay(v.effectiveFrom))
      const to=next?Math.min(stop,toCalendarDay(next.effectiveFrom)-1):stop
      planned+=scheduledDays(v,from,to)*v.slots.length
    }
  }
  return {planned,taken:marks.length}
}
