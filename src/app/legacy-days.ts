import { computed, reactive } from 'vue'
import { selected, today, week } from './calendar'
import { demoDays } from './demo'
import { emptyLegacyDay } from './history-data'

export const metrics=[
  {label:'Самочувствие',icon:'heart',color:'#ff97af',max:10,unit:' / 10'},
  {label:'Старая отметка',icon:'pill',color:'#75dfc7',max:1,unit:''},
  {label:'Медитация',icon:'lotus',color:'#7cbbff',max:1440,unit:' мин'},
  {label:'ОКР',icon:'repeat',color:'#c0a3ff',max:100,unit:' / 100'},
  {label:'Чтение',icon:'check',color:'#c0a3ff',max:1,unit:''},
  {label:'Английский',icon:'check',color:'#c0a3ff',max:1,unit:''},
  {label:'Концентрация',icon:'check',color:'#c0a3ff',max:10,unit:' / 10'}
] as const
export const days=reactive(demoDays(today.value))
export const dayAt=(date:string)=>days[date] ??= emptyLegacyDay()
export const current=computed(()=>dayAt(selected.value))
export const totals=computed(()=>{
  const expenses = week.value.flatMap(date => days[date]?.expenses ?? [])
  return { cost: expenses.reduce((sum, item) => sum + item.amount, 0) }
})
