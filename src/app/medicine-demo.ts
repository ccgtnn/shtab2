import {parseMedicineData,type IntakeKey} from '../modules/medicine'
import { shift } from '../shared/calendar'

export function sampleMedicine(date:string){
  const startsOn=shift(date,-69),marks:IntakeKey[]=[]
  function course(name:string,dosage:string,...times:string[]){
    const id=crypto.randomUUID(),slots=times.map(time=>({id:crypto.randomUUID(),time}))
    for(let i=0;i<70;i++){
      slots.forEach((slot,j)=>{
        if(i===0?times.length===1:(i+j)%5!==2)marks.push({medicineId:id,slotId:slot.id,date:shift(date,-i)})
      })
    }
    return {id,startsOn,endsOn:null,archivedOn:null,versions:[{name,dosage,effectiveFrom:startsOn,weekdays:null,slots}]}
  }
  return parseMedicineData({medicines:[course('Витамин D','1 капсула','09:30'),course('Магний','1 таблетка','11:00','19:00')],marks})
}
