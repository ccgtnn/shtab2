import {computed,onMounted,onUnmounted,ref} from 'vue'
import {eveningAvailable,type Wellbeing} from '../modules/wellbeing'
import { refreshToday, selected, today } from './calendar'
import {indicators} from './wellbeing-entry'

export function useEvening(){
  const time=ref(new Date().toTimeString().slice(0,5))
  let timer:number
  function tick(){
    clearTimeout(timer)
    refreshToday()
    const now=new Date()
    time.value=now.toTimeString().slice(0,5)
    timer=window.setTimeout(tick,60000-now.getSeconds()*1000-now.getMilliseconds())
  }
  onMounted(()=>{
    tick()
    window.addEventListener('focus',tick)
    document.addEventListener('visibilitychange',tick)
  })
  onUnmounted(()=>{
    clearTimeout(timer)
    window.removeEventListener('focus',tick)
    document.removeEventListener('visibilitychange',tick)
  })
  return computed(()=>eveningAvailable(selected.value,today.value,time.value))
}

export function dayStatus(row:Wellbeing|null,available:boolean){
  if(selected.value>today.value)return 'Будущий день'
  if(!available)return 'Оценки с 19:00'
  if(row?.kind==='overall')return 'Общая оценка'
  const count=indicators.filter(({key})=>row?.[key]!=null).length
  if(count===4)return 'Все оценки внесены'
  if(count)return 'Заполнено '+count+' из 4'
  return row?'Только наблюдения':'Нет оценок'
}
