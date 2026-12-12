export function time(value: number | null) {
  if (value === null) return '—'
  const minutes = ((Math.round(value) % 1440) + 1440) % 1440
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}
export const points = (v: number | null) => (v === null ? '—' : Number(v.toFixed(1)).toLocaleString('ru-RU'))
export function lengthText(value: number | null) {
  if (value === null) return '—'
  const m = Math.round(value)
  return Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'
}
export function label(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) {
  return new Date(date + 'T12:00Z').toLocaleDateString('ru-RU', { ...options, timeZone: 'UTC' })
}

export const fullDate = (date: string) => label(date, { day: 'numeric', month: 'short', year: 'numeric' })

export const money=(v:number)=>(v/100).toLocaleString('ru-RU',{minimumFractionDigits:v%100 ? 2 : 0})+' ₽'
export const duration=(v:number)=>{
  const minutes=Math.round(v)
  return v?Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0'):'—'
}
