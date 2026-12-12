import Dexie, { type Table } from 'dexie'

interface RecordSet<T> {
  id: string
  version: number
  updatedAt: string
  mutation: string
  data: T
}

interface Options<T> {
  migrate?: (data: unknown) => T
  migrationVersion?: number
  validate?: (data: T, previous: T | undefined) => T
}

export function localStore<T>(name: string, { migrate, migrationVersion = 2, validate }: Options<T> = {}) {
  const db = new Dexie(name)
  db.version(1).stores({ records: 'id' })
  if (migrate) {
    db.version(migrationVersion).stores({ records: 'id' }).upgrade(transaction =>
      transaction.table<RecordSet<unknown>, string>('records').toCollection().modify(record => {
        record.data = migrate(record.data)
        record.version++
      }))
  }
  const table: Table<RecordSet<T>, string> = db.table('records')
  let channel: BroadcastChannel | null = null
  try {
    if (typeof BroadcastChannel === 'function') channel = new BroadcastChannel(name)
  } catch {
    // Restricted contexts can deny the channel. Foreground reads still reconcile tabs.
  }
  const read = () => table.get('active')

  async function updateRecord(transform: (data: T | undefined) => T, version: number, mutation: string) {
    const result = await db.transaction('rw', table, async () => {
      const old = await read()
      if (old?.mutation === mutation) return { version: old.version, data: old.data, changed: false }
      if ((old?.version ?? 0) !== version) throw Error('conflict')
      const next = transform(old?.data)
      const data = validate ? validate(next, old?.data) : next
      await table.put({ id: 'active', version: version + 1, updatedAt: new Date().toISOString(), mutation, data })
      return { version: version + 1, data, changed: true }
    })
    if (result.changed && channel) {
      try {
        channel.postMessage(result.version)
      } catch {
        // The transaction has already committed. Notification failure cannot undo it.
      }
    }
    return result
  }

  async function update(transform: (data: T | undefined) => T, version: number, mutation: string) {
    return (await updateRecord(transform, version, mutation)).version
  }

  function replace(data: T, version: number, mutation: string) {
    return update(() => data, version, mutation)
  }

  function close() {
    channel?.close()
    db.close()
  }

  return { read, replace, update, updateRecord, channel, close }
}
