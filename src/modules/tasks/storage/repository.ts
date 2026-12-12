import type { localStore } from '../../../shared/storage/local'
import { archiveTask, createTask, editTask, setCompleted, setMainTask, setTaskDate, type NewTask } from '../domain/actions'
import type { LocalDate, OccurrenceKey, TaskData, TaskId } from '../domain/model'

import { reconcileTimer, type Segment } from '../domain/timers'

interface Write {
  now?: number
  version: number
  mutation: string
}

export function taskRepository<T extends { taskData: TaskData, timers?: Segment[] }>(
  store: Pick<ReturnType<typeof localStore<T>>, 'read' | 'update'>, empty: () => T,
) {
  function update(transform: (data: TaskData) => TaskData, { version, mutation, now }: Write) {
    return store.update(raw => {
      const snapshot = raw ?? empty()
      const taskData = transform(snapshot.taskData)
      if (!snapshot.timers) return { ...snapshot, taskData }
      return { ...snapshot, taskData, timers:reconcileTimer(taskData,snapshot.timers,now ?? Date.now()) }
    }, version, mutation)
  }

  return {
    async read() {
      const current = await store.read()
      return { version: current?.version ?? 0, ...(current?.data ?? empty()).taskData }
    },
    create(input: NewTask, write: Write) {
      return update(data => createTask(data, input), write)
    },
    edit(id: TaskId, title: string, write: Write) {
      return update(data => editTask(data, id, title), write)
    },
    setDate(key: OccurrenceKey, date: LocalDate | null, write: Write) {
      return update(data => setTaskDate(data, key, date), write)
    },
    setCompleted(key: OccurrenceKey, completed: boolean, write: Write) {
      return update(data => setCompleted(data, key, completed), write)
    },
    setMain(key: OccurrenceKey, write: Write) {
      return update(data => setMainTask(data, key), write)
    },
    archive(id: TaskId, write: Write) {
      return update(data => archiveTask(data, id), write)
    },
  }
}
