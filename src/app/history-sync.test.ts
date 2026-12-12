import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

const name = crypto.randomUUID()
const date = '2025-01-01'
const row = {id:crypto.randomUUID(),date,exercise:'pushups' as const,reps:12}
const connections: {close():void}[] = []

function deferred<T>(){
  let resolve!: (value:T)=>void
  const promise=new Dexie.Promise<T>(done=>{resolve=done})
  return {promise,resolve}
}

async function setup(channel=false){
  vi.resetModules()
  if(!channel)vi.stubGlobal('BroadcastChannel',undefined)
  vi.stubGlobal('window',new EventTarget())
  vi.stubGlobal('document',{hidden:false,querySelector:vi.fn(()=>null)})
  const api=await import('./history-data')
  const open=api.openHistory
  const other=open(name,()=>date)
  connections.push(other.storage)
  let connection!: typeof other
  const spy=vi.spyOn(api,'openHistory').mockImplementation((_,now,publish)=>{
    connection=open(name,now,publish)
    return connection
  })
  const ui=await import('./history')
  const store=connection.storage
  spy.mockRestore()
  connections.push(store)
  await ui.start()
  const data=api.emptyBackup()
  data.ocd=[{date,id:crypto.randomUUID(),score:1}]
  expect(await ui.restore(data)).toBe(true)
  const read=vi.spyOn(store,'read')
  return {ui,other,store,read,data}
}

afterEach(async()=>{
  for(const db of connections.splice(0))db.close()
  await Dexie.delete(name)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('публикует один коммит без перечитывания, повтор не меняет состояние и другие разделы',async()=>{
  const {ui,read,other}=await setup()
  const {days}=await import('./legacy-days')
  const day=days[date], ratings=ui.ratings.value
  expect(day).toBeDefined()
  const base=ui.planBaseline()
  const get=vi.spyOn(IDBObjectStore.prototype,'get')
  const put=vi.spyOn(IDBObjectStore.prototype,'put')
  await ui.commitHome('create',row,base,'same')
  expect(get).toHaveBeenCalledTimes(1)
  expect(put).toHaveBeenCalledTimes(1)
  const saved=ui.exercises.value
  await ui.commitHome('create',row,base,'same')
  expect(put).toHaveBeenCalledTimes(1)
  expect(ui.exercises.value).toBe(saved)
  expect(saved.home).toEqual([row])
  expect(ui.ratings.value).toBe(ratings)
  expect(days[date]).toBe(day)
  expect(read).not.toHaveBeenCalled()
  expect(await other.storage.read()).toMatchObject({version:2,data:{workouts:{home:[row]},ocd:ratings}})
})

it('отмена транзакции после put не публикует новую ревизию',async()=>{
  const {ui,other}=await setup()
  const put=IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype,'put').mockImplementationOnce(function(this:IDBObjectStore,value){
    const request=put.call(this,value)
    request.addEventListener('success',()=>this.transaction.abort())
    return request
  })
  await expect(ui.commitHome('create',row,ui.planBaseline())).rejects.toThrow()
  expect(ui.planBaseline().version).toBe(1)
  expect(ui.exercises.value.home).toHaveLength(0)
  expect((await other.storage.read())?.version).toBe(1)
})

it('объединяет события без канала, перечитывает после изменения во время чтения',async()=>{
  const {ui,other,read,store,data}=await setup()
  const stale=await other.storage.read()
  const pending=deferred<typeof stale>()
  read.mockReturnValueOnce(pending.promise)
  window.dispatchEvent(new Event('focus'))
  window.dispatchEvent(new Event('visibilitychange'))
  window.dispatchEvent(new Event('focus'))
  await nextTick()
  expect(read).toHaveBeenCalledTimes(1)
  await other.storage.replace({...data,ocd:[]},1,'remote')
  window.dispatchEvent(new Event('focus'))
  expect(read).toHaveBeenCalledTimes(1)
  pending.resolve(stale)
  await vi.waitFor(()=>expect(ui.planBaseline().version).toBe(2))
  expect(ui.ratings.value).toEqual([])
  expect(store.channel).toBeNull()
  expect(read).toHaveBeenCalledTimes(2)
})

it('запоздавшее чтение не заменяет восстановленную копию',async()=>{
  const {ui,other,read,data}=await setup()
  const stale=await other.storage.read()
  const pending=deferred<typeof stale>()
  read.mockReturnValueOnce(pending.promise)
  window.dispatchEvent(new Event('focus'))
  await nextTick()
  expect(await ui.restore({...data,ocd:[]})).toBe(true)
  pending.resolve(stale)
  await nextTick()
  expect(ui.planBaseline().version).toBe(2)
  expect(ui.ratings.value).toEqual([])
})

it('при конфликте получает изменения другой вкладки и отклоняет старый черновик',async()=>{
  const {ui,other,data}=await setup()
  const draft=ui.planBaseline()
  await other.storage.replace({...data,ocd:[]},1,'other')
  await expect(ui.commitHome('create',row,draft)).rejects.toThrow(/вкладке/)
  expect(ui.ratings.value).toEqual([])
  expect(ui.planBaseline().version).toBe(2)
  expect(ui.exercises.value.home).toHaveLength(0)
})

it('уведомление при открытой форме не перезаписывает черновик',async()=>{
  const {ui,other,data}=await setup(true)
  vi.mocked(document.querySelector).mockReturnValue({} as Element)
  await other.storage.replace({...data,ocd:[]},1,'other')
  await vi.waitFor(()=>expect(ui.failed.value).toBe(true))
  expect(ui.ratings.value).toEqual(data.ocd)
  expect(ui.planBaseline().version).toBe(1)
})

it('редактор привычек сохраняет без перечитывания и не теряет подход при восстановлении',async()=>{
  const {ui,read,other,data}=await setup()
  const {legacyHabitData}=await import('./history-data')
  data.habitData=legacyHabitData({},date)
  expect(await ui.restore(data)).toBe(true)
  await ui.commitHome('create',row,ui.planBaseline())
  const {days}=await import('./legacy-days')
  const original=days[date]
  await ui.commitHabitEditor({kind:'mark',id:data.habitData.habits[0]!.id,date,value:true},ui.habitMarkBaseline(),date)
  expect(read).not.toHaveBeenCalled()
  expect(days[date]).not.toBe(original)
  expect(days[date]?.values[4]).toBe(1)
  const saved=ui.snapshot()
  expect(saved.workouts.home).toEqual([row])
  expect(saved.habitData.marks).toHaveLength(1)
  expect(saved).toEqual((await other.storage.read())?.data)
  expect(await ui.restore(data)).toBe(true)
  expect(ui.exercises.value.home).toHaveLength(0)
  expect(await ui.restore(saved)).toBe(true)
  expect(ui.snapshot()).toEqual(saved)
})

it('принимает сообщение во время записи и не применяет одну ревизию повторно',async()=>{
  const {ui,read,other,data,store}=await setup(true)
  const saving=ui.commitHome('create',row,ui.planBaseline())
  store.channel!.dispatchEvent(new MessageEvent('message',{data:2}))
  expect(read).not.toHaveBeenCalled()
  await saving
  const saved=ui.exercises.value
  await vi.waitFor(()=>expect(read).toHaveBeenCalledTimes(1))
  await other.storage.replace(data,2,'newer')
  await vi.waitFor(()=>expect(ui.planBaseline().version).toBe(3))
  expect(saved.home).toEqual([row])
  expect(ui.exercises.value.home).toHaveLength(0)
})

it('при конфликте редактора привычек без канала показывает подтверждённое состояние',async()=>{
  const {ui,other,data}=await setup()
  const {legacyHabitData}=await import('./history-data')
  data.habitData=legacyHabitData({},date)
  expect(await ui.restore(data)).toBe(true)
  const draft=ui.habitMarkBaseline()
  await other.storage.replace({...data,ocd:[]},draft.version,'changed')
  await expect(ui.commitHabitEditor({kind:'mark',id:data.habitData.habits[0]!.id,date,value:true},draft,date))
    .rejects.toThrow(/вкладке/)
  expect(ui.ratings.value).toEqual([])
  expect(ui.habitsForDisplay.value.marks).toEqual([])
})

it('при пропуске ревизии редактор применяет и несвязанные изменения',async()=>{
  const {ui,other,data}=await setup()
  const {legacyHabitData}=await import('./history-data')
  data.habitData=legacyHabitData({},date)
  await other.storage.replace({...data,ocd:[]},1,'changed')
  const draft=await ui.readHabitEditor()
  await ui.commitHabitEditor({kind:'mark',id:data.habitData.habits[0]!.id,date,value:true},draft,date)
  expect(ui.ratings.value).toEqual([])
  expect(ui.habitsForDisplay.value.marks).toHaveLength(1)
  expect(ui.snapshot()).toEqual((await other.storage.read())?.data)
})

it('очередь сохраняет старую отметку и траты, отклоняет повреждённую запись',async()=>{
  const {ui,other,data}=await setup()
  const {selected}=await import('./calendar')
  selected.value=date
  data.days[date]={values:[1,null,null],expenses:[]}
  expect(await ui.restore(data)).toBe(true)
  ui.addExpense({title:'Проезд',amount:200})
  await vi.waitFor(()=>expect(ui.planBaseline().version).toBe(3))
  const saved=await other.storage.read()
  expect(saved?.data).toEqual(ui.snapshot())
  expect(saved?.data.days[date]?.values[0]).toBe(1)
  ui.addExpense({title:'Ошибка',amount:-1})
  await vi.waitFor(()=>expect(ui.failed.value).toBe(true))
  expect(await other.storage.read()).toEqual(saved)
})
