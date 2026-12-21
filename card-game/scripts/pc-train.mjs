import {availableParallelism,homedir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {profiles} from '../src/lab/schedule.ts'
import {checkpoint,save} from './pc-files.mjs'
import {specialize} from './pc-specialist.mjs'

const root=join(process.env.LOCALAPPDATA||homedir(),'VoidBreakers','V0.16.29')
const workers=Math.min(4,Math.max(1,availableParallelism()-1))

async function launch(){
  const lock=createServer(socket=>socket.destroy())
  const address=process.platform==='win32'?String.raw`\\.\pipe\vb2-specialists-01629`:{host:'127.0.0.1',port:41629}
  lock.listen(address)
  await once(lock,'listening')
  try{
    console.log('Результаты:',root,'\nПотоков:',workers,'· Ctrl+C для остановки')
    const queue=profiles.map((_,i)=>i),results={}
    async function next(){
      while(queue.length){
        const index=queue.shift(),{id,name}=profiles[index]
        console.log(name,'· проверка прогресса')
        const worker=new Worker(new URL(import.meta.url),{workerData:index})
        worker.on('message',message=>{
          if(typeof message==='string')return console.log(name,'·',message)
          results[id]=message
          save(root,'report',results)
          console.log(Object.keys(results).length+'/'+profiles.length,name,
            message.promoted?'· чемпион':'· остаётся тактик')
        })
        const [code]=await once(worker,'exit')
        if(code||!results[id])throw Error('Прервано обучение '+name)
      }
    }
    await Promise.all(Array.from({length:workers},next))
    console.log('Готово. Чемпионы:',Object.keys(results).filter(id=>results[id].promoted).join(', ')||'нет')
  }finally{lock.close()}
}

if(isMainThread){
  launch().catch(error=>{
    console.error(error.code==='EADDRINUSE'?'Обучение уже запущено.':error)
    process.exit(1)
  })
}else{
  const id=profiles[workerData].id
  const store=checkpoint(join(root,'progress'),id)
  const {model,selection}=await specialize(workerData,store,undefined,undefined,
    message=>parentPort.postMessage(message))
  save(join(root,'models'),id,model)
  if(selection.promoted)save(join(root,'champions'),id,model)
  parentPort.postMessage(selection)
}
