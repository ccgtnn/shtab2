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
  const result = await page.evaluate(async includeMedicine=>{
    const {emptyBackup,openHistory,parseBackup}=await import('/shtab2/src/app/history-data.ts')
    const today='2026-01-01'
    const db=openHistory('synthetic-workouts',()=>today)
    const data=emptyBackup()
    let n=0
    const id=()=> 'abcdef12-3456-4456-8456-'+String(++n).padStart(12,'0')
    const catalog=Array.from({length:6},id)
    const {home,sessions}=data.workouts
    for(let t=Date.UTC(2021,0,1); t<Date.UTC(2026,0,1); t+=86400000){
      const day=new Date(t), date=day.toISOString().slice(0,10)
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
  },process.argv.includes('--medicine'))
  console.log({os:platform(),arch:arch(),cpu:cpus()[0].model,node:process.version,chromium:browser.version(),...result})
} finally {
  await browser.close()
  await server.close()
}
