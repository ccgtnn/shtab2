import { computed, reactive, toRaw } from 'vue'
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

type Day = ReturnType<typeof emptyLegacyDay>
function sameDay(a:Day,b:Day){
  return a.sleep===b.sleep && a.values.every((v,i)=>v===b.values[i])
    && a.tasks.length===b.tasks.length && a.tasks.every((task,i)=>{
      const next=b.tasks[i]!
      return task.name===next.name && task.main===next.main && task.done===next.done
    })
    && a.expenses.length===b.expenses.length && a.expenses.every((item,i)=>{
      const next=b.expenses[i]!
      return item.title===next.title && item.amount===next.amount
    })
}

export function applyDays(projected:Record<string,Day>){
  const previous=toRaw(days)
  for(const date in previous)if(!Object.hasOwn(projected,date))delete days[date]
  for(const date in projected){
    const old=previous[date], day=projected[date]!
    if(!old || !sameDay(old,day))days[date]=day
  }
}
