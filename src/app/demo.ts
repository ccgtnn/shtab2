// Синтетические примеры для оболочки V1. Заменить запросами модулей по мере их подключения.
import { computed, reactive, ref } from 'vue'
export function dateKey(d: Date) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function shift(key:string, delta:number) {
  const d=new Date(key+'T12:00:00')
  d.setDate(d.getDate()+delta)
  return dateKey(d)
}
const start=dateKey(new Date())
export const selected=ref(start)
export const today=ref(start)
export function refreshToday() {
  const date = dateKey(new Date())
  if (selected.value === today.value && !document.querySelector('dialog[open]')) selected.value = date
  today.value = date
  return date
}
export const title=computed(()=>{
  const s=new Date(selected.value+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'})
  return s.charAt(0).toUpperCase()+s.slice(1)
})
export const metrics=[
  {label:'Самочувствие',icon:'heart',color:'#ff97af',max:10,unit:' / 10'},
  {label:'Витамин D',icon:'pill',color:'#75dfc7',max:1,unit:''},
  {label:'Медитация',icon:'lotus',color:'#7cbbff',max:1440,unit:' мин'},
  {label:'ОКР',icon:'repeat',color:'#c0a3ff',max:100,unit:' / 100'},
  {label:'Чтение',icon:'check',color:'#c0a3ff',max:1,unit:''},
  {label:'Английский',icon:'check',color:'#c0a3ff',max:1,unit:''},
  {label:'Концентрация',icon:'check',color:'#c0a3ff',max:10,unit:' / 10'}
] as const
const samples=[
  [7,1,null,0,1,null,8],[6,1,null,20,null,1,5],[null,null,5,64,1,null,7],
  [8,1,null,12,1,1,null],[6,null,10,82,null,null,8],[9,1,null,null,1,null,6],
  [null,1,5,35,null,null,null]
]
function sample(i:number) {
  return {
    sleep:[515,370,430,395,420,485,460][i] ?? 0,
    values:(samples[i] || Array<number|null>(7).fill(null)).slice(),
    tasks:i===6?['Разобрать план на неделю','Заняться TypeScript','Ответить на письмо'].map((name,j)=>({name,done:j===2,main:j===0})):[],
    expenses:i===6?[{title:'Продукты',amount:86000}]:[] as {title:string,amount:number}[]
  }
}
export const days=reactive<Record<string,ReturnType<typeof sample>>>({})
for(let i=0;i<7;i++) days[shift(start,i-6)]=sample(i)
export const dayAt=(date:string)=>days[date] ??= sample(-1)
export const current=computed(()=>dayAt(selected.value))
export const week=computed(()=>Array.from({length:7},(_,i)=>{
  const key=shift(selected.value,i-6)
  return {key,day:days[key]}
}))
export const totals=computed(()=>{
  const records=week.value.flatMap(r=>r.day?[r.day]:[])
  const sleep=records.filter(d=>d.sleep)
  return {tasks:records.flatMap(d=>d.tasks).filter(t=>t.done).length,
    sleep:Math.round(sleep.reduce((s,d)=>s+d.sleep,0)/sleep.length)||0,
    cost:records.flatMap(d=>d.expenses).reduce((s,e)=>s+e.amount,0),
    meditation:records.reduce((s,d)=>s+(d.values[2]??0),0)}
})
export const money=(v:number)=>(v/100).toLocaleString('ru-RU',{minimumFractionDigits:v%100 ? 2 : 0})+' ₽'
export const duration=(v:number)=>v?Math.floor(v/60)+':'+String(v%60).padStart(2,'0'):'—'
