import {z} from 'zod'
import {clock,localDate,uuid} from '../../../shared/daily'
import {toCalendarDay} from '../../../shared/calendar'

const text=z.string().trim().min(1)
const slot=z.strictObject({id:uuid,time:clock}).readonly()
const weekday=z.int().min(1).max(7)
export const versionSchema=z.strictObject({
  effectiveFrom:localDate,name:text,dosage:text,
  weekdays:z.array(weekday).min(1).max(7).readonly().nullable(),
  slots:z.array(slot).min(1).readonly(),
}).readonly()
const medicineSchema=z.strictObject({
  id:uuid,startsOn:localDate,endsOn:localDate.nullable(),archivedOn:localDate.nullable(),
  versions:z.array(versionSchema).min(1).readonly(),
}).readonly()
export const keySchema=z.strictObject({medicineId:uuid,date:localDate,slotId:uuid}).readonly()
const schema=z.strictObject({
  medicines:z.array(medicineSchema).readonly(),
  marks:z.array(keySchema).readonly(),
}).readonly()

export type Medicine=z.infer<typeof medicineSchema>
export type MedicineVersion=z.infer<typeof versionSchema>
export type IntakeKey=z.infer<typeof keySchema>
export type MedicineData=z.infer<typeof schema>

export function signature(key:IntakeKey){
  return [key.date,key.medicineId,key.slotId].join('/')
}

export function versionOn(medicine:Medicine,date:string){
  if(date<medicine.startsOn || (medicine.endsOn && date>medicine.endsOn)
    || (medicine.archivedOn && date>medicine.archivedOn))return
  for(let i=medicine.versions.length-1;i>=0;i--){
    const version=medicine.versions[i]!
    if(version.effectiveFrom<=date)return version
  }
}

export function weekdayOf(day:number){
  // 1970-01-01 was Thursday. Normalize negative calendar days too.
  return ((day+3)%7+7)%7+1
}

export function scheduleOn(medicine:Medicine,date:string){
  const version=versionOn(medicine,date)
  if(version?.weekdays && !version.weekdays.includes(weekdayOf(toCalendarDay(date))))return
  return version
}

export function resolveIntake(medicine:Medicine|undefined,key:IntakeKey){
  const version=medicine && scheduleOn(medicine,key.date)
  const slot=version?.slots.find(s=>s.id===key.slotId)
  if(!version||!slot)throw new RangeError('Приём отсутствует в расписании этой даты.')
  return {...key,name:version.name,dosage:version.dosage,time:slot.time}
}

function claim(keys:Set<string>,value:string){
  if(keys.has(value))throw new RangeError('Повторяющийся идентификатор или время приёма.')
  keys.add(value)
}

export function parseMedicineData(input:unknown,today:string):MedicineData{
  localDate.parse(today)
  const data=schema.parse(input)
  const medicines=new Map<string,Medicine>()
  const ids=new Set<string>()
  for(const medicine of data.medicines){
    const {id,startsOn,endsOn,archivedOn,versions}=medicine
    claim(ids,id)
    medicines.set(id,medicine)
    if(versions[0]!.effectiveFrom!==startsOn || (endsOn && endsOn<startsOn)
      || (archivedOn && archivedOn>today))throw new RangeError('Неверные даты курса или архива.')
    const owned=new Set<string>()
    let previous=''
    for(const version of versions){
      const {weekdays,effectiveFrom,slots}=version
      if(effectiveFrom<=previous || (endsOn && effectiveFrom>endsOn))
        throw new RangeError('Нарушен порядок версий или срок курса.')
      previous=effectiveFrom
      if(weekdays && new Set(weekdays).size!==weekdays.length)
        throw new RangeError('День недели указан дважды.')
      const seen=new Set<string>(), times=new Set<string>()
      for(const slot of slots){
        claim(seen,slot.id)
        claim(times,slot.time)
        if(!owned.has(slot.id)){
          claim(ids,slot.id)
          owned.add(slot.id)
        }
      }
    }
  }
  const marks=new Set<string>()
  for(const key of data.marks){
    if(key.date>today)throw new RangeError('Нельзя отметить будущую дату.')
    claim(marks,signature(key))
    resolveIntake(medicines.get(key.medicineId),key)
  }
  return data
}
