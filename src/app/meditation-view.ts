import {computed} from 'vue'
import {dailyMinutes,summary,sessionsOn} from '../modules/meditation'
import {practice} from './history'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'

const minutes=computed(()=>dailyMinutes(practice.value))
export const selectedSessions=computed(()=>selected.value>today.value?[]:sessionsOn(practice.value,selected.value))
export const practiceDay=computed(()=>selected.value>today.value?undefined:minutes.value.get(selected.value))
export const practiceWeek=computed(()=>period(7))
export function period(length:number){
  return summary(practice.value,shift(selected.value,1-length),selected.value,today.value)
}
export function practiceCells(start:string,count:number){
  return Array.from({length:count},(_,i)=>{
    const date=shift(start,i),future=date>today.value
    const value=future?undefined:minutes.value.get(date)
    return {date,value,state:future?'future':!value?'empty':value<=5?'short':'long',
      label:date+' · '+(future?'Будущий день':value?value+' мин':'Нет записи')}
  })
}
