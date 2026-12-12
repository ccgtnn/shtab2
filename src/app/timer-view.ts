import { computed, onUnmounted, ref, watch } from 'vue'
import { activeTimer, dayWindow, elapsed, type OccurrenceKey } from '../modules/tasks'
import { refreshToday, selected } from './calendar'
import { timers } from './history'

export const running = computed(()=>activeTimer(timers.value))
export const clock = ref(Date.now())
export const keyOf = (key:OccurrenceKey)=>key.taskId+key.origin

export function usePlanClock() {
  let interval:number | undefined
  function tick() {
    clock.value = Date.now()
    refreshToday()
  }
  function sync() {
    window.clearInterval(interval)
    if (document.hidden) return
    tick()
    if (running.value) interval = window.setInterval(tick,1000)
  }
  watch(running,sync,{immediate:true})
  document.addEventListener('visibilitychange',sync)
  window.addEventListener('pageshow',sync)
  window.addEventListener('focus',sync)
  onUnmounted(()=>{
    window.clearInterval(interval)
    document.removeEventListener('visibilitychange',sync)
    window.removeEventListener('pageshow',sync)
    window.removeEventListener('focus',sync)
  })
}

const closed = computed(()=>{
  const totals = new Map<string,number>()
  let sum = 0
  const windows = new Map<string,[number,number]>()
  const date = selected.value
  for (const s of timers.value) {
    if (!windows.has(s.zone)) windows.set(s.zone,dayWindow(date,s.zone))
    if (s.end===null) continue
    const key = keyOf(s)
    totals.set(key,(totals.get(key) ?? 0)+elapsed(s,s.end))
    sum += elapsed(s,s.end,windows.get(s.zone))
  }
  return {totals,sum,windows}
})

export function duration(key?:OccurrenceKey) {
  const {totals,sum,windows} = closed.value
  const value = key ? totals.get(keyOf(key)) ?? 0 : sum
  const s = running.value
  if (!s || (key && keyOf(key)!==keyOf(s))) return value
  return value + elapsed(s,clock.value,key ? undefined : windows.get(s.zone))
}

export function formatTime(ms:number) {
  const seconds = Math.floor(ms/1000)
  const pad = (n:number)=>String(n).padStart(2,'0')
  const minutes = Math.floor(seconds/60)
  return (minutes>=60 ? Math.floor(minutes/60)+':'+pad(minutes%60) : minutes)+':'+pad(seconds%60)
}
