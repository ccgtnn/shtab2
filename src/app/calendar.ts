import { computed, ref } from 'vue'
import { dateKey, shift } from '../shared/calendar'
import { label } from '../shared/format'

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
  const s=label(selected.value,{weekday:'short',day:'numeric',month:'long'})
  return s.charAt(0).toUpperCase()+s.slice(1)
})

export const week = computed(() => Array.from({ length: 7 }, (_, i) => shift(selected.value, i - 6)))
