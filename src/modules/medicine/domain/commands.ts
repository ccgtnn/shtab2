import {z} from 'zod'
import {localDate,uuid} from '../../../shared/daily'
import {
  keySchema,parseMedicineData,resolveIntake,signature,versionSchema,
  type IntakeKey,type Medicine,type MedicineData,type MedicineVersion,
} from './model'

export function createMedicine(data:MedicineData,medicine:Medicine,today:string){
  localDate.parse(today)
  if(medicine.archivedOn && medicine.archivedOn>today)
    throw new RangeError('Нельзя создать лекарство с будущей датой архивирования.')
  return parseMedicineData({...data,medicines:[...data.medicines,medicine]})
}

function update(data:MedicineData,id:string,today:string,change:(m:Medicine)=>Medicine){
  const key=uuid.parse(id)
  localDate.parse(today)
  const current=data.medicines.find(m=>m.id===key)
  if(!current)throw new RangeError('Лекарство не найдено.')
  const next=change(current)
  return parseMedicineData({...data,medicines:data.medicines.map(m=>m===current?next:m)})
}

export function reviseMedicine(data:MedicineData,id:string,input:MedicineVersion,today:string){
  const version=versionSchema.parse(input)
  const date=version.effectiveFrom
  return update(data,id,today,current=>{
    if(current.archivedOn)throw new RangeError('Лекарство в архиве.')
    if(date<today || date<current.startsOn || (current.endsOn && date>current.endsOn))
      throw new RangeError('Дата изменения вне курса или в прошлом.')
    if(data.marks.some(mark=>mark.medicineId===current.id && mark.date>=date))
      throw new RangeError('Уже есть отметки. Выберите дату после отмеченного дня.')
    const versions=current.versions.filter(v=>v.effectiveFrom!==date)
    versions.push(version)
    versions.sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom))
    return {...current,versions}
  })
}

export function archiveMedicine(data:MedicineData,id:string,today:string){
  return update(data,id,today,m=>({...m,archivedOn:m.archivedOn??today}))
}

export function setIntake(data:MedicineData,input:IntakeKey,taken:boolean,today:string){
  const key=keySchema.parse(input)
  localDate.parse(today)
  z.boolean().parse(taken)
  if(key.date>today)throw new RangeError('Нельзя отметить будущую дату.')
  resolveIntake(data.medicines.find(m=>m.id===key.medicineId),key)
  const target=signature(key)
  const index=data.marks.findIndex(m=>signature(m)===target)
  if((index>=0)===taken)return data
  const marks=taken?[...data.marks,key]:data.marks.filter((_,i)=>i!==index)
  return parseMedicineData({...data,marks})
}
