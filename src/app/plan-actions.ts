import {
  archiveTask, createTask, editTask, getDayPlan, setCompleted, setMainTask, setTaskDate,
  type LocalDate, type TaskData, type TaskId, type TaskOccurrence,
} from '../modules/tasks'

type Row = TaskOccurrence & { readonly date: LocalDate }
export type PlanEdit =
  | { kind: 'create', id: TaskId, title: string, date: LocalDate | null }
  | { kind: 'edit', row: Row, title: string, date: LocalDate | null }
  | { kind: 'date', row: Row, date: LocalDate | null }
  | { kind: 'complete', row: Row, completed: boolean }
  | { kind: 'main' | 'archive', row: Row }

export function applyPlanEdit(data: TaskData, edit: PlanEdit, today: LocalDate): TaskData {
  if (edit.kind === 'create') return createTask(data, edit)
  const { row } = edit
  const actual = getDayPlan(data, row.date).find(item => item.taskId === row.taskId && item.origin === row.origin)
  if (!actual) throw new RangeError('План изменился. Откройте дело заново.')
  switch (edit.kind) {
    case 'complete':
      if (edit.completed && actual.date > today) throw new RangeError('Нельзя выполнить будущее дело.')
      return setCompleted(data, actual, edit.completed)
    case 'main': return setMainTask(data, actual)
    case 'archive': return archiveTask(data, actual.taskId)
    case 'date': return setTaskDate(data, actual, edit.date)
    case 'edit': {
      const renamed = editTask(data, actual.taskId, edit.title)
      return setTaskDate(renamed, actual, edit.date)
    }
  }
}
