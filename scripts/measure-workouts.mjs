// Run separately from CI. The temporary browser context has its own origin storage.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { cpus, platform, arch } from 'node:os'

// Instrument only the temporary Vite server. Keep the same probes for both revisions.
const probes = {
  name:'storage-measurements', enforce:'pre',
  transform(code,id){
    if(id.endsWith('/src/shared/storage/local.ts'))return code
      .replace("() => table.get('active')",`async () => {
        const m=window.sample, t=performance.now()
        const row=await table.get('active')
        if(m){
          m[m.reads++?'reread':'read']+=performance.now()-t
          m.done?.()
        }
        return row
      }`)
      .replace('const next = transform', 'const startCommand=performance.now(); const next = transform')
      .replace('const data = validate', 'const startValidation=performance.now(); const data = validate')
      .replace('await table.put', `if(window.sample){
        const m=window.sample
        m.writes++
        m.command+=startValidation-startCommand
        m.validation=performance.now()-startValidation
        m.save=performance.now()
      }
      await table.put`)
      .replace('if (result.changed)', 'if(window.sample)window.sample.save=performance.now()-window.sample.save; if (result.changed)')
    if(id.endsWith('/src/app/history.ts'))return (code+"\nexport { nextTick, watch } from 'vue'\n")
      .replace(/storage\.replace\((snapshot|draft)\(\),/,`storage.replace((()=>{
        const t=performance.now(), result=$1()
        if(window.sample)window.sample.prepare=performance.now()-t
        return result
      })(),`)
      .replace(/function display\(.*\)\{/, '$&\n  const startApply=performance.now()')
      .replace('projectDays(data)',`(() => {
        const t=performance.now(), result=projectDays(data)
        if(window.sample)window.sample.projection=performance.now()-t
        return result
      })()`)
      .replace('local.value=true','local.value=true; if(window.sample)window.sample.apply=performance.now()-startApply-window.sample.projection')
  },
}
const full=process.argv.includes('--full')
const server = await createServer({plugins:full?[probes]:[],server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']})
try {
  const page = await browser.newPage({timezoneId:'UTC',viewport:{width:390,height:844}})
  // Fix the calendar only. Leave performance.now() and the event loop native.
  await page.addInitScript(()=>{
    const fixed=Date.parse('2026-01-01T12:00:00Z')
    window.Date=new Proxy(Date,{
      construct:(target,args)=>Reflect.construct(target,args.length?args:[fixed]),
      get:(target,key)=>key==='now'?()=>fixed:Reflect.get(target,key),
      apply:target=>new target(fixed).toString(),
    })
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector("main")
  const result = await page.evaluate(async ({includeMedicine,full})=>{
    const {emptyBackup,openHistory,parseBackup}=await import('/shtab2/src/app/history-data.ts')
    const today='2026-01-01'
    const db=openHistory(full?'shtab2-local':'synthetic-workouts',()=>today)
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
    const size=()=>new TextEncoder().encode(JSON.stringify(data)).length
    if(full){
      const ui=await import('/shtab2/src/app/history.ts')
      const {nextTick,watch}=ui
      const {getHabitDay}=await import('/shtab2/src/modules/habits/index.ts')
      const {createTask,getDayPlan}=await import('/shtab2/src/modules/tasks/index.ts')
      const {legacyHabitData,projectDays}=await import('/shtab2/src/app/history-data.ts')
      data.taskData=createTask(data.taskData,{id:id(),date:today,title:'Задача'})
      data.habitData=legacyHabitData({},today)
      const medicine=data.medicine.medicines[0]
      const key={date:today,medicineId:medicine.id,slotId:medicine.versions[0].slots[0].id}
      const set={id:id(),date:today,exercise:'pushups',reps:15}
      const rating={id:id(),date:today,score:0}
      const row=getDayPlan(data.taskData,today)[0]
      const mark={kind:'mark',id:data.habitData.habits[0].id,date:today,value:true}
      const quick=getHabitDay(data.habitData.habits[1],[],today,today)
      const actions={
        home:()=>ui.commitHome('create',set,ui.planBaseline()),
        medicine:()=>ui.commitMedicine({kind:'mark',key,taken:true}),
        ocd:()=>ui.commitOcd({kind:'save',row:rating},ui.planBaseline(),crypto.randomUUID()),
        task:()=>ui.commitPlan({kind:'complete',row,completed:true}),
        habit:()=>ui.commitHabitEditor(mark,ui.habitMarkBaseline(),today),
        quick:async()=>{
          const start=performance.now()
          const result=ui.markHabitToday(quick,true)
          if(typeof result!=='string'){
            if((await result)!=='saved')throw Error('Missing quick mark')
            return
          }
          // V6.14 returned synchronously before its expense queue finished.
          if(result!=='saved')throw Error('Missing quick mark')
          window.sample.command=performance.now()-start
          await new Promise(resolve=>{
            const stop=watch(ui.busy,busy=>{if(!busy){stop();resolve()}})
          })
          if(ui.failed.value)throw Error(ui.status.value)
        },
        focus:async()=>{
          await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('Missing focus probe')),10000)
            window.sample.done=()=>{clearTimeout(timer);resolve()}
            window.dispatchEvent(new Event('focus'))
          })
        },
      }
      const samples=[], validations=[], loads=[]
      for(let round=0;round<=5;round++){
        window.sample=null
        const startValidation=performance.now()
        parseBackup(data,today)
        if(round)validations.push(performance.now()-startValidation)
        if(!await ui.restore(data))throw Error(ui.status.value)
        await nextTick()
        const startLoad=performance.now()
        const initial=await db.storage.read()
        projectDays(parseBackup(initial.data,today))
        if(round)loads.push(performance.now()-startLoad)
        for(const [action,run] of Object.entries(actions)){
          const m=window.sample={reads:0,writes:0,read:0,prepare:0,command:0,validation:0,save:0,reread:0,projection:0,apply:0}
          const start=performance.now()
          await run()
          await nextTick()
          document.querySelector('main').getBoundingClientRect()
          const total=performance.now()-start
          if(!m.reads || m.writes!==Number(action!=='focus') || m.save>total)throw Error('Check measurement probes')
          delete m.done
          if(round)samples.push({action,...m,total})
        }
        window.sample=null
        const saved=await db.storage.read()
        if(saved.data.ocd.at(-1).id!==rating.id||saved.data.workouts.home.at(-1).id!==set.id||
          saved.data.medicine.marks.at(-1).date!==today||saved.data.habitData.marks.length!==2||
          !getDayPlan(saved.data.taskData,today)[0].completed)throw Error('Missing changes')
      }
      db.storage.close()
      const rows=Object.keys(actions).map(action=>{
        const group=samples.filter(s=>s.action===action)
        return Object.fromEntries(Object.keys(group[0]).map(k=>[k,k==='action'?action:
          +group.map(s=>s[k]).sort((a,b)=>a-b)[2].toFixed(1)]))
      })
      const median=values=>+values.sort((a,b)=>a-b)[2].toFixed(1)
      return {bytes:size(),validationMs:median(validations),loadMs:median(loads),rows}
    }
    const bytes=size()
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
  },{includeMedicine:process.argv.includes('--medicine')||full,full})
  console.log({os:platform(),arch:arch(),cpu:cpus()[0].model,node:process.version,chromium:browser.version(),...result})
} finally {
  await browser.close()
  await server.close()
}
