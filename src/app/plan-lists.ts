import { label } from '../shared/format'
import { computed, ref, watch } from 'vue'
import { getPile, getUnfinished, getUpcoming, type TaskOccurrence } from '../modules/tasks'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'
import { activeTasks, plan } from './history'

export function dateText(date: string) {
  return label(date, {
    day:'numeric', month:'short', year:date.slice(0,4) === today.value.slice(0,4) ? undefined : 'numeric',
  })
}

export function usePlanLists() {
  const pile = computed(() => getPile(activeTasks.value))
  const lateLimit = ref(10)
  const late = computed(() => getUnfinished(activeTasks.value, today.value, {
    limit: lateLimit.value + 1, exclude: selected.value,
  }))
  const moreLate = computed(() => late.value.length > lateLimit.value)
  function expandLate() { lateLimit.value += 20 }
  const through = ref('')
  watch(today, () => { through.value = '' })
  const upcoming = computed(() => getUpcoming(activeTasks.value, today.value,
    through.value || shift(today.value,14), true))
  const other = (row:TaskOccurrence) => row.date !== selected.value
  const more = computed(() => !!upcoming.value.next || (!through.value && upcoming.value.later.some(other)))
  function expand() {
    const next = upcoming.value.next
    through.value = next ? shift(next,27) : shift(today.value,14)
  }

  const owners = computed(() => new Map(activeTasks.value.tasks.map(task => [task.id,task])))
  const items = (rows:TaskOccurrence[]) => rows.map(row => ({row, task:owners.value.get(row.taskId)!}))
  const lists = computed(() => {
    const byDate = new Map<string,TaskOccurrence[]>()
    const {soon,later} = upcoming.value
    for (const row of through.value ? [...soon,...later] : soon) {
      if (!other(row)) continue
      const group = byDate.get(row.date) ?? []
      group.push(row)
      byDate.set(row.date,group)
    }
    return [
      {kind:'main', label:'Дело дня', items:plan.value.filter(item => item.row.main)},
      {kind:'day', label:'Дела', items:plan.value.filter(item => !item.row.main)},
      {kind:'link', label:'Куча', items:[]},
      {kind:'late', label:'Незавершённые', items:items(late.value.slice(0,lateLimit.value))},
      ...Array.from(byDate, ([date,rows]) => ({kind:'future', label:date, items:items(rows)})),
    ].filter(group => group.kind==='link' || group.items.length)
  })
  const inbox = computed(() => [{kind:'pile',label:'Входящие',items:items(pile.value)}])
  return {pile, lists, inbox, more, expand, moreLate, expandLate}
}
