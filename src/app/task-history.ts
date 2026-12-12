import { getDayPlan, parseTaskId, type Task, type TaskData, type TaskOccurrence } from '../modules/tasks'

interface LegacyTask {
  name: string
  done: boolean
  main: boolean
}

export function migrateTasks(days: Record<string, { tasks: LegacyTask[] }>): TaskData {
  const tasks: Task[] = []
  const occurrences: TaskOccurrence[] = []
  for (const date of Object.keys(days).sort()) {
    days[date]!.tasks.forEach(({ name, done, main }, index) => {
      // UUIDv8: дата и позиция однозначны даже для одинаковых названий при повторном импорте.
      const id = parseTaskId(date.replaceAll('-', '') + '-0000-8000-8000-' + index.toString(16).padStart(12, '0'))
      tasks.push({ id, title: name, repeat: null, archived: false })
      occurrences.push({ taskId: id, origin: null, originalDate: date, date, completed: done, main })
    })
  }
  return { tasks, occurrences }
}

export function displayPlan(data: TaskData, date: string) {
  const owners = new Map(data.tasks.map(task => [task.id, task]))
  return getDayPlan(data, date)
    .sort((a, b) => Number(b.main) - Number(a.main))
    .map(row => ({ row, task: owners.get(row.taskId)! }))
}

// Для недельных итогов достаточно сохранённых вхождений. Повторы вычисляются для выбранной даты.
export function storedPlans(data: TaskData) {
  const plans = new Map<string, LegacyTask[]>()
  const owners = new Map(data.tasks.map(task => [task.id, task]))
  for (const row of data.occurrences) {
    const task = owners.get(row.taskId)!
    if (!row.date || (task.archived && !row.completed)) continue
    const plan = plans.get(row.date) ?? []
    const item = { name: task.title, done: row.completed, main: row.main }
    if (row.main) plan.unshift(item)
    else plan.push(item)
    plans.set(row.date, plan)
  }
  return plans
}
