import {computed} from 'vue'
import {entryOn,statistics,trend} from '../modules/ocd'
import {ratings} from './history'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'

export const currentRating=computed(()=>selected.value>today.value?null:entryOn(ratings.value,selected.value))
export const ocdWeek=computed(()=>period(7))
export function period(days:number){
  return statistics(ratings.value,shift(selected.value,1-days),selected.value,today.value)
}
export const averageText=(n:number|null)=>n==null?'—':n.toLocaleString('ru-RU',{maximumFractionDigits:1})
export function tint(score:number){
  return {'--intensity':15+score*.85+'%'}
}
export function cells(start:string,count:number){
  return trend(ratings.value,start,shift(start,count-1),today.value).map(({date,score,future})=>({
    date,score,state:future?'future':score===null?'empty':score===0?'zero':'rated',
    style:tint(score??0),label:date+' · '+(future?'Будущий день':score===null?'Нет отметки':score+' / 100'),
  }))
}
