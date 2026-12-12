import {computed} from 'vue'
import {getIntakes,getMedicineDays,getMedicineTotals} from '../modules/medicine'
import {medicineData,local} from './history'
import { days } from './legacy-days'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'

export const intakes=computed(()=>getIntakes(medicineData.value,selected.value))
export const progress=computed(()=>getMedicineTotals(medicineData.value,selected.value,selected.value,today.value))
export const legacy=computed(()=>local.value&&days[selected.value]?.values[1]===1)
export const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
export const states={full:'Принято',partial:'Частично',empty:'Без отметок',off:'Нет плана',future:'Будущее'}
export function cells(start:string,length:number,id?:string){
  const days=getMedicineDays(medicineData.value,start,shift(start,length-1),today.value,id)
  return Array.from({length},(_,i)=>{
    const d=days[i],date=shift(start,i)
    const state=!d?'future':!d.planned?'off':!d.taken?'empty':d.taken===d.planned?'full':'partial'
    return {date,state,label:date+' · '+states[state]+(d?.planned?' '+d.taken+'/'+d.planned:'')}
  })
}
