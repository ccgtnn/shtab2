import { z } from 'zod'
import { sleep, overlappingNights, defaultTarget, targetWindow, type Night, type SleepInput } from '../modules/sleep'
import { wellbeing, type Wellbeing } from '../modules/wellbeing'
import { weight, type Weight } from '../modules/weight'

type Fact = { readonly id: string, readonly date: string }
type Operations<T extends Fact, I> = {
  create(rows: readonly T[], value: I): T[]
  edit(rows: readonly T[], id: string, value: I): T[]
  remove(rows: readonly T[], id: string): T[]
  restore(rows: readonly T[], value: I): T[]
}

// Проверка полей принадлежит домену. Индексы позволяют читать длинную историю за один проход.
function records<T extends Fact, I>(api: Operations<T,I>) {
  return z.array(z.unknown()).transform((items, ctx) => {
    const dates = new Set<string>()
    const ids = new Set<string>()
    const rows: T[] = []
    for (const item of items) {
      try {
        const row = api.create([], item as I)[0]!
        if (!item || typeof item !== 'object' || !('date' in item) || item.date !== row.date ||
          ids.has(row.id) || dates.has(row.date)) throw new RangeError()
        ids.add(row.id)
        dates.add(row.date)
        rows.push(row)
      } catch {
        ctx.addIssue({code:'custom',path:[rows.length],message:'Ошибка записи или повтор даты/UUID'})
        return z.NEVER
      }
    }
    return rows
  })
}

export const previousBodySchema = z.strictObject({
  sleep: records<Night,SleepInput>(sleep),
  wellbeing: records<Wellbeing,Wellbeing>(wellbeing),
  weight: records<Weight,Weight>(weight),
  target: z.strictObject({bed:z.string(),wake:z.string()}).transform(({bed,wake},ctx)=>{
    try { return targetWindow(bed,wake) }
    catch {
      ctx.addIssue({code:'custom',message:'Ошибка целевого окна'})
      return z.NEVER
    }
  }).nullable(),
})
// Разрешение из схемы 7 привязано к UUID и обеим границам UTC.
// После удаления или исправления конфликта оно исчезает и не переносится на новую ночь.
export function legacySleepKeys(rows: readonly Night[]) {
  const conflicts = overlappingNights(rows)
  return rows.flatMap(row => row.kind === 'interval' && conflicts.has(row.id)
    ? [row.id + '/' + row.start + '/' + row.end] : [])
}

export const bodySchema = previousBodySchema.extend({
  legacySleep: z.array(z.string()).optional(),
}).transform(({legacySleep, ...body},ctx)=>{
  const allowed = new Set(legacySleep)
  const keys = legacySleepKeys(body.sleep)
  if (keys.some(key=>!allowed.has(key)) || body.sleep.some(row=>row.kind==='interval'&&!row.target)) {
    ctx.addIssue({code:'custom',message:'Проверьте пересечения сна и режим ночи'})
    return z.NEVER
  }
  return keys.length ? {...body,legacySleep:keys} : body
})

export function freezeTarget(input:SleepInput,body:BodyData):SleepInput {
  return input.kind==='duration'?input:{...input,target:input.target??body.target??defaultTarget}
}

export type BodyData = z.output<typeof bodySchema>
export function emptyBody(): BodyData {
  return {sleep:[],wellbeing:[],weight:[],target:null}
}

// UUIDv8: отдельное пространство для каждого типа, последние восемь цифр — YYYYMMDD.
function migratedId(type: 'sleep'|'wellbeing', date: string) {
  return 'b0d70000-0000-8000-8000-' + (type === 'sleep' ? '0001' : '0002') + date.replaceAll('-','')
}

export function migrateBody(days: Record<string,{sleep:number,values:(number|null)[]}>) {
  const body = emptyBody()
  for (const [date, day] of Object.entries(days)) {
    if (day.sleep > 0) body.sleep.push({kind:'duration',id:migratedId('sleep',date),date,minutes:day.sleep})
    const rating = day.values[0]
    if (rating != null) body.wellbeing.push({kind:'overall',id:migratedId('wellbeing',date),date,rating})
  }
  return body
}

type Write = {version:number,mutation:string}
interface Store<S> {
  read(): Promise<{version:number,data:S}|undefined>
  update(transform:(raw:S|undefined)=>S,version:number,mutation:string):Promise<number>
}

export function bodyRepository<S extends {body:BodyData}>(store:Store<S>, empty:()=>S) {
  function update(change:(data:BodyData)=>Partial<BodyData>, write:Write) {
    return store.update(raw=>{
      const data=raw ?? empty()
      return {...data,body:{...data.body,...change(data.body)}}
    },write.version,write.mutation)
  }

  function repository<T extends Fact & I,I>(api:Operations<T,I>, select:(body:BodyData)=>T[],
    patch:(rows:T[])=>Partial<BodyData>, prepare:(value:I,b:BodyData)=>I=value=>value) {
    return {
      create:(value:I,w:Write)=>update(b=>patch(api.create(select(b),prepare(value,b))),w),
      edit:(id:string,value:I,w:Write)=>update(b=>patch(api.edit(select(b),id,prepare(value,b))),w),
      remove:(id:string,w:Write)=>update(b=>patch(api.remove(select(b),id)),w),
      restore:(value:T,w:Write)=>update(b=>patch(api.restore(select(b),prepare(value,b))),w),
    }
  }

  return {
    async read(){
      const record=await store.read()
      return {version:record?.version ?? 0,...(record?.data.body ?? emptyBody())}
    },
    sleep:repository<Night,SleepInput>(sleep,b=>b.sleep,sleep=>({sleep}),freezeTarget),
    wellbeing:repository<Wellbeing,Wellbeing>(wellbeing,b=>b.wellbeing,wellbeing=>({wellbeing})),
    weight:repository<Weight,Weight>(weight,b=>b.weight,weight=>({weight})),
    setTarget:(bed:string,wake:string,w:Write)=>update(()=>({target:targetWindow(bed,wake)}),w),
  }
}
