import { day, parseTaskId, type OccurrenceKey, type TaskData, type TaskId } from './model'
import { getDayPlan } from './selectors'

export interface Segment extends OccurrenceKey {
  id: TaskId
  start: number
  end: number | null
  zone: string
}

export type TimerCommand =
  | ({kind:'start', id:TaskId, zone:string} & OccurrenceKey)
  | {kind:'stop', id:TaskId, end?:number}

const FORGOTTEN_MS = 8 * 3600_000
const DAY_MS = 86400_000

export function timerIssue(segment:Segment, now:number) {
  if (now < segment.start) return 'clock'
  if (now - segment.start >= FORGOTTEN_MS) return 'forgotten'
  return null
}

function calendar(zone:string) {
  const format = new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
  return (stamp:number) => format.format(stamp).padStart(10,'0')
}

// Search for civil date boundaries, including skipped midnight and 23/25-hour days.
export function dayWindow(date:string, zone:string): [number,number] {
  const local = calendar(zone)
  const center = day(date)*DAY_MS
  function boundary(after:boolean) {
    let lo = center - 2*DAY_MS
    let hi = center + 3*DAY_MS
    while (lo < hi) {
      const mid = Math.floor((lo+hi)/2)
      const d = local(mid)
      if (d < date || (after && d === date)) lo = mid+1
      else hi = mid
    }
    return lo
  }
  return [boundary(false),boundary(true)]
}

export function elapsed(s:Segment, now:number, bounds?:[number,number]) {
  const end = s.end ?? now
  return Math.max(0,Math.min(end,bounds?.[1] ?? end)-Math.max(s.start,bounds?.[0] ?? s.start))
}

export function activeTimer(log:readonly Segment[]) {
  const last = log.at(-1)
  return last?.end === null ? last : undefined
}

function eligible(data:TaskData, key:OccurrenceKey, date:string) {
  return getDayPlan(data,date).some(row=>row.taskId===key.taskId && row.origin===key.origin && !row.completed)
}

function close(log:Segment[], s:Segment, now:number, end?:number) {
  if (end === undefined && timerIssue(s,now)) throw new RangeError('Сначала уточните окончание таймера в плане.')
  const stamp = end ?? now
  if (!Number.isSafeInteger(stamp) || stamp<s.start || stamp>Math.max(now,s.start)) {
    throw new RangeError('Проверьте время окончания и системные часы.')
  }
  return [...log.slice(0,-1),{...s,end:stamp}]
}

export function applyTimer(data:TaskData, log:Segment[], command:TimerCommand, now:number):Segment[] {
  const active = activeTimer(log)
  if (command.kind==='stop') {
    return active?.id===command.id ? close(log,active,now,command.end) : log
  }
  const {taskId,origin,zone} = command
  const id = parseTaskId(command.id)
  if (log.some(s=>s.id===id) || (active?.taskId===taskId && active.origin===origin)) return log
  if (!eligible(data,command,calendar(zone)(now))) throw new RangeError('Запуск доступен только для открытых дел на сегодня.')
  const previous = active ? close(log,active,now) : log
  if ((previous.at(-1)?.end ?? now)>now) throw new RangeError('Часы переведены назад. Исправьте системное время.')
  return [...previous,{id,taskId,origin,zone,start:now,end:null}]
}

export function reconcileTimer(data:TaskData, log:Segment[], now:number) {
  const s = activeTimer(log)
  if (!s || eligible(data,s,calendar(s.zone)(s.start))) return log
  return close(log,s,now)
}

export function validTimers(data:TaskData, log:Segment[]) {
  const owners = new Map(data.tasks.map(task=>[task.id,task]))
  const ids = new Set<TaskId>()
  let previous = -Infinity
  const calendars = new Map<string,ReturnType<typeof calendar>>()
  try {
    for (const s of log) {
      const task = owners.get(s.taskId)
      if (!task || ids.has(s.id) || s.start<previous || (s.end!==null && s.end<s.start)) return false
      if (task.repeat) {
        if (!s.origin || s.origin<task.repeat.start || (day(s.origin)-day(task.repeat.start))%task.repeat.everyDays) return false
      } else if (s.origin!==null) return false
      if (!calendars.has(s.zone)) calendars.set(s.zone,calendar(s.zone))
      if (s.end===null && !eligible(data,s,calendars.get(s.zone)!(s.start))) return false
      previous = s.end ?? Infinity
      ids.add(s.id)
    }
    return true
  } catch { return false }
}
