// Run separately from CI. The temporary browser context has its own origin storage.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { cpus, platform, arch } from 'node:os'

const server = await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']})
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  const result = await page.evaluate(async ({includeMedicine,full})=>{
    const {emptyBackup,openHistory,parseBackup,projectDays}=await import('/shtab2/src/app/history-data.ts')
    const today='2026-01-01'
    const db=openHistory('synthetic-workouts',()=>today)
    const data=emptyBackup()
    let n=0
    const id=()=> 'abcdef12-3456-4456-8456-'+String(++n).padStart(12,'0')
    const catalog=Array.from({length:6},id)
    const {home,sessions}=data.workouts
    for(let t=Date.UTC(2021,0,1); t<Date.UTC(2026,0,1); t+=86400000){
      const day=new Date(t), date=day.toISOString().slice(0,10)
      if(full){
        data.body.sleep.push({id:id(),kind:'duration',date,minutes:450})
        data.body.wellbeing.push({id:id(),kind:'metrics',date,energy:7,mood:8,symptoms:[]})
        data.body.weight.push({id:id(),date,grams:70000})
        data.meditation.push({id:id(),date,minutes:10})
        data.ocd.push({id:id(),date,score:day.getUTCDate()%10})
      }
      for(const exercise of ['pushups','squats']){
        for(let i=0;i<3;i++) home.push({id:id(),date,exercise,reps:12+i})
      }
      if([1,3,5].includes(day.getUTCDay())) sessions.push({
        id:id(),date,exercises:catalog.map((exerciseId,i)=>({
          exerciseId,name:'Упражнение '+i,grams:12500+i*1000,
          sets:Array.from({length:4},()=>({id:id(),reps:10})),
        })),
      })
    }
    if(includeMedicine){
      const medicineId=id()
      const slots=['08:00','13:00','20:00'].map(time=>({id:id(),time}))
      const startsOn='2021-01-01'
      data.medicine.medicines.push({id:medicineId,startsOn,endsOn:null,archivedOn:null,
        versions:[{effectiveFrom:startsOn,name:'Пример',dosage:'А',weekdays:null,slots}]})
      for(let t=Date.UTC(2021,0,1);t<Date.UTC(2026,0,1);t+=86400000){
        const date=new Date(t).toISOString().slice(0,10)
        for(const slot of slots)data.medicine.marks.push({medicineId,slotId:slot.id,date})
      }
    }
    const bytes=new TextEncoder().encode(JSON.stringify(data)).length
    const version=await db.storage.replace(data,0,'seed')
    if(full){
      db.storage.close()
      const start=performance.now()
      parseBackup(data,today)
      const validationMs=performance.now()-start
      const begin=performance.now()
      const local=openHistory('synthetic-workouts',()=>today)
      const record=await local.storage.read()
      projectDays(parseBackup(record.data,today))
      const loadMs=performance.now()-begin
      const medicine=data.medicine.medicines[0]
      const key={date:today,medicineId:medicine.id,slotId:medicine.versions[0].slots[0].id}
      const set={id:id(),date:today,exercise:'pushups',reps:15}
      const rating={id:id(),date:today,score:0}
      const t0=performance.now()
      const v=await local.workouts.home.create(set,{version,mutation:'add'})
      const t1=performance.now()
      const w=await local.medicine.setIntake(key,true,{version:v,mutation:'take'})
      const t2=performance.now()
      await local.ocd({kind:'save',row:rating},w,'rating')
      const t3=performance.now()
      const saved=await local.storage.read()
      local.storage.close()
      if(saved.data.ocd.at(-1).id!==rating.id||saved.data.workouts.home.at(-1).id!==set.id||
        saved.data.medicine.marks.at(-1).date!==today)throw Error('Missing changes')
      return {bytes,validationMs,loadMs,homeMs:t1-t0,medicineMs:t2-t1,ocdMs:t3-t2}
    }
    if(includeMedicine){
      const medicine=data.medicine.medicines[0]
      const key={date:today,medicineId:medicine.id,slotId:medicine.versions[0].slots[0].id}
      const begin=performance.now()
      await db.medicine.setIntake(key,true,{version,mutation:'take'})
      const saveMs=performance.now()-begin
      const saved=await db.storage.read()
      if(saved.data.medicine.marks.at(-1).date!==today)throw Error('Missing intake')
      db.storage.close()
      return {home:home.length,sessions:sessions.length,marks:data.medicine.marks.length,bytes,saveMs}
    }
    const start=performance.now()
    parseBackup(data,today)
    const validationMs=performance.now()-start
    const row={id:id(),date:today,exercise:'pushups',reps:15}
    const begin=performance.now()
    await db.workouts.home.create(row,{version,mutation:'add'})
    const saveMs=performance.now()-begin
    const saved=await db.storage.read()
    if(saved.data.workouts.home.at(-1).id!==row.id) throw Error('Missing set')
    db.storage.close()
    return {home:home.length,sessions:sessions.length,bytes,validationMs,saveMs}
  },{includeMedicine:process.argv.includes('--medicine')||process.argv.includes('--full'),full:process.argv.includes('--full')})
  console.log({os:platform(),arch:arch(),cpu:cpus()[0].model,node:process.version,chromium:browser.version(),...result})
} finally {
  await browser.close()
  await server.close()
}
