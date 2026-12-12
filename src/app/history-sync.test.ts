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

async function setup(channel=false, signalDuringStart=false){
  vi.resetModules()
  if(!channel)vi.stubGlobal('BroadcastChannel',undefined)
  vi.stubGlobal('window',new EventTarget())
  vi.stubGlobal('document',{hidden:false,querySelector:vi.fn(()=>null)})
  const api=await import('./history-data')
  const open=api.openHistory
  const other=open(name,()=>date)
  connections.push(other.storage)
  let connection!: typeof other
  const spy=vi.spyOn(api,'openHistory').mockImplementation((_,now,publish,journals)=>{
    connection=open(name,now,publish,journals)
    return connection
  })
  const ui=await import('./history')
  const store=connection.storage
  spy.mockRestore()
  connections.push(store)
  if(signalDuringStart){
    const get=store.read
    vi.spyOn(store,'read').mockImplementationOnce(()=>{
      const initial=get()
      store.channel!.dispatchEvent(new MessageEvent('message',{data:1}))
      return initial
    })
  }
  await ui.start()
  if(signalDuringStart){
    await vi.waitFor(()=>expect(store.read).toHaveBeenCalledTimes(2))
    vi.mocked(store.read).mockRestore()
  }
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
  expect(await ui.restore(data)).toBe(false)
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

async function setupMarks(){
  const context=await setup()
  const {ui,data}=context
  const {today}=await import('./calendar')
  const {legacyHabitData}=await import('./history-data')
  const {getHabitDay}=await import('../modules/habits')
  data.habitData=legacyHabitData({},today.value)
  expect(await ui.restore(data)).toBe(true)
  const days=data.habitData.habits.map(h=>getHabitDay(h,[],today.value,today.value))
  return {...context,check:days[0]!,rating:days[2]!}
}

it('последовательность быстрых отметок, снятие и оценка во время записи подхода',async()=>{
  const {ui,check,rating,other,read}=await setupMarks()
  const saving=ui.commitHome('create',row,ui.planBaseline())
  const results=await Promise.all([ui.markHabitToday(check,true),ui.markHabitToday(rating,4),
    ui.markHabitToday(check,null),ui.markHabitToday(rating,9)])
  await saving
  expect(results).toEqual(['saved','saved','saved','saved'])
  expect(read).not.toHaveBeenCalled()
  expect(ui.habitsForDisplay.value.marks.map(mark=>mark.value)).toEqual([9])
  expect(ui.exercises.value.home).toEqual([row])
  expect((await other.storage.read())?.data).toEqual(ui.snapshot())
})

it('быстрая отметка не публикуется до коммита и после отмены транзакции',async()=>{
  const {ui,check,other}=await setupMarks()
  const put=IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype,'put').mockImplementationOnce(function(this:IDBObjectStore,value){
    const request=put.call(this,value)
    request.addEventListener('success',()=>this.transaction.abort())
    return request
  })
  const action=ui.markHabitToday(check,true)
  expect(ui.habitsForDisplay.value.marks).toEqual([])
  expect(await action).toBe('failed')
  expect(ui.habitsForDisplay.value.marks).toEqual([])
  expect((await other.storage.read())?.version).toBe(2)
})

it('конфликт не переносит ожидающие отметки на чужую ревизию',async()=>{
  const {ui,check,rating,other,data}=await setupMarks()
  await other.storage.replace({...data,ocd:[]},2,'foreign')
  expect(await Promise.all([ui.markHabitToday(check,true),ui.markHabitToday(rating,9)])).toEqual(['failed','failed'])
  expect(ui.habitsForDisplay.value.marks).toEqual([])
  expect(ui.ratings.value).toEqual([])
  expect((await other.storage.read())?.version).toBe(3)
})

it.each([true,false])('очередь расходов и отметок не блокируется, первая трата — %s',async(expenseFirst)=>{
  const {ui,check,other}=await setupMarks()
  const {selected}=await import('./calendar')
  const expense={title:'Метро',amount:5000}
  if(expenseFirst)ui.addExpense(expense)
  const action=ui.markHabitToday(check,true)
  if(!expenseFirst)ui.addExpense(expense)
  expect(await action).toBe('saved')
  await vi.waitFor(()=>expect(ui.planBaseline().version).toBe(4))
  const record=await other.storage.read()
  expect(record?.data.days[selected.value]?.expenses).toEqual([expense])
  expect(record?.data.habitData.marks).toHaveLength(1)
  expect(ui.snapshot()).toEqual(record?.data)
})

it('повтор mutation быстрой отметки не создаёт следующую ревизию',async()=>{
  const {ui,check,other}=await setupMarks()
  const mutation=crypto.randomUUID()
  const get=vi.spyOn(IDBObjectStore.prototype,'get')
  const put=vi.spyOn(IDBObjectStore.prototype,'put')
  expect(await ui.markHabitToday(check,true,mutation)).toBe('saved')
  expect(get).toHaveBeenCalledTimes(1)
  expect(await ui.markHabitToday(check,true,mutation)).toBe('saved')
  expect(put).toHaveBeenCalledTimes(1)
  expect((await other.storage.read())?.version).toBe(3)
  expect(ui.habitsForDisplay.value.marks).toHaveLength(1)
})

it('отказ BroadcastChannel не блокирует запуск и подтверждённую запись',async()=>{
  vi.stubGlobal('BroadcastChannel',class {
    constructor(){throw new DOMException('blocked','SecurityError')}
  })
  const {ui,store}=await setup(true)
  expect(store.channel).toBeNull()
  expect(ui.planBaseline().version).toBe(1)
})

it('ошибка уведомления после коммита не маскирует успешную запись',async()=>{
  const {ui,other,store}=await setup(true)
  store.channel!.close()
  await ui.commitHome('create',row,ui.planBaseline())
  expect(ui.exercises.value.home).toEqual([row])
  expect((await other.storage.read())?.version).toBe(ui.planBaseline().version)
})

it('замена снимка не обгоняет поставленную в очередь отметку',async()=>{
  const {ui,check,data,other}=await setupMarks()
  const action=ui.markHabitToday(check,true)
  expect(await ui.restore(data)).toBe(false)
  expect(await action).toBe('saved')
  expect((await other.storage.read())?.data.habitData.marks).toHaveLength(1)
})

it('возврат из кэша страниц без канала подхватывает запись другой вкладки',async()=>{
  const {ui,other,data,read}=await setup()
  await other.storage.replace(data,1,'other')
  window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}))
  window.dispatchEvent(new Event('focus'))
  await vi.waitFor(()=>expect(ui.planBaseline().version).toBe(2))
  expect(read).toHaveBeenCalledTimes(1)
  await other.storage.replace(data,2,'next')
  window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}))
  await vi.waitFor(()=>expect(ui.planBaseline().version).toBe(3))
})

it('не публикует запись при исчерпании квоты и допускает повтор',async()=>{
  const {ui,other}=await setup()
  vi.spyOn(IDBObjectStore.prototype,'put').mockImplementationOnce(()=>{
    throw new DOMException('full','QuotaExceededError')
  })
  const base=ui.planBaseline()
  await expect(ui.commitHome('create',row,base,'retry')).rejects.toThrow()
  expect(ui.exercises.value.home).toHaveLength(0)
  expect((await other.storage.read())?.version).toBe(1)
  await ui.commitHome('create',row,base,'retry')
  expect(ui.exercises.value.home).toEqual([row])
})

it('не теряет уведомление во время первого чтения',async()=>{
  await setup(true,true)
})
