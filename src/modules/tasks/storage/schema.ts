import { z } from 'zod'
import { day, parseTaskId, type Task, type TaskData } from '../domain/model'

const id = z.guid().transform(parseTaskId)
const date = z.iso.date()
const task = z.strictObject({
  id, title: z.string().trim().min(1), archived: z.boolean(),
  repeat: z.strictObject({ start: date, everyDays: z.int().positive() }).nullable(),
})
const occurrence = z.strictObject({
  taskId: id, origin: date.nullable(), originalDate: date.nullable(), date: date.nullable(),
  completed: z.boolean(), main: z.boolean(),
})

function scheduled(task: Task, date: string) {
  if (!task.repeat || date < task.repeat.start) return false
  return (day(date) - day(task.repeat.start)) % task.repeat.everyDays === 0
}

function consistent(data: TaskData) {
  const owners = new Map(data.tasks.map(item => [item.id, item]))
  if (owners.size !== data.tasks.length) return false
  const origins = new Set<string>()
  const dates = new Set<string>()
  const mains = new Set<string>()
  for (const row of data.occurrences) {
    const owner = owners.get(row.taskId)
    const key = row.taskId + row.origin
    if (!owner || origins.has(key)) return false
    origins.add(key)
    if (owner.repeat) {
      if (!row.origin || row.originalDate !== row.origin || !scheduled(owner, row.origin)) return false
    } else if (row.origin !== null) return false
    if (row.date === null) {
      if (row.completed || row.main) return false
      continue
    }
    const slot = row.taskId + row.date
    if (!row.originalDate || dates.has(slot)) return false
    dates.add(slot)
    if (row.main) {
      if (mains.has(row.date) || (owner.archived && !row.completed)) return false
      mains.add(row.date)
    }
  }
  if (data.tasks.some(item => !item.repeat && !origins.has(item.id + null))) return false
  // На занятую дату серии можно переносить только после переноса её исходного вхождения.
  return data.occurrences.every(row => !row.date || origins.has(row.taskId + row.date)
    || !scheduled(owners.get(row.taskId)!, row.date))
}

export const taskDataSchema = z.strictObject({
  tasks: z.array(task), occurrences: z.array(occurrence),
}).refine(consistent, 'Нарушена целостность дел или вхождений')

const stamp = z.int().min(-62135596800000).max(253402300799999)
export const timerSchema = z.array(z.strictObject({
  id, taskId:id, origin:date.nullable(), start:stamp, end:stamp.nullable(), zone:z.string().min(1),
}))
