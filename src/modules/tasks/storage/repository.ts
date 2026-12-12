import type { localStore } from '../../../shared/storage/local'
import { archiveTask, createTask, editTask, setCompleted, setMainTask, setTaskDate, type NewTask } from '../domain/actions'
import type { LocalDate, OccurrenceKey, TaskData, TaskId } from '../domain/model'

interface Write {
  version: number
  mutation: string
}

export function taskRepository<T extends { taskData: TaskData }>(
  store: Pick<ReturnType<typeof localStore<T>>, 'read' | 'update'>, empty: () => T,
) {
  function update(transform: (data: TaskData) => TaskData, { version, mutation }: Write) {
    return store.update(raw => {
      const snapshot = raw ?? empty()
      return { ...snapshot, taskData: transform(snapshot.taskData) }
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
