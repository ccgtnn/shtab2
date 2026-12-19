import {game,type Frame} from './series.ts'
import {train} from './train.ts'
import {initial,type Model,type Sample} from '../ai/model.ts'
import {title,type Entry,type Report} from '../ai/archive.ts'
import {roster,standard,type Local} from './roster.ts'
import {pairing} from './schedule.ts'

export type Job={local?:Local,mode:'train'|'match',seed:number,count:number,budget:number,a:number,b:number,
  left?:Entry,right?:Entry,cycles:number,id:number}
export type EventData={kind:'progress',phase:string,n:number,total:number,frame:Frame,pair:ReturnType<typeof pairing>,names:string[],replay?:Frame[]}
  |{kind:'save',model?:Entry,reports:Report[],games:number,positions:number}
  |{kind:'done'}|{kind:'error',message:string}
const send=(event:EventData)=>self.postMessage(event)
let paused=false
const yieldThread=()=>new Promise(resolve=>setTimeout(resolve,0))
async function run(j:Job){
  let parent=j.left,seed=j.seed
  const data=j.local?roster(j.local):standard
  const names=data.labels.map(p=>p.name)
  const memory:Sample[]=[]
  for(let cycle=0;cycle<j.cycles;cycle++){
    let games=0,positions=0
    const reports:Report[]=[]
    async function play(phase:string,left:Entry|undefined,right:Entry|undefined,count:number,learn=false){
      const report:Report={label:title(left)+(j.local?" · свои карты":""),opponent:title(right),w:0,l:0,d:0,byDeck:{},seed,budget:j.budget,thinking:0,decisions:0}
      for(let n=0;n<count;n++){
        const pair=pairing(n,seed,j.a,j.b,names.length)
        const bots:(Model|null)[]=[left?.model??null,right?.model??null]
        const it=game(pair,bots,j.budget,data)
        const labels=[0,1].map(i=>names[i?pair.second:pair.first]+' · '+title(i===pair.seat?left:right))
        let last=-Infinity
        for(;;){
          while(paused)await new Promise(resolve=>setTimeout(resolve,60))
          const step=it.next()
          if(step.done){
            const {winner,samples,frames}=step.value
            report.thinking+=step.value.thinking
            report.decisions+=step.value.decisions
            games++
            if(learn){
              positions+=samples.length
              memory.push(...samples)
              if(memory.length>4096)memory.splice(0,memory.length-4096)
            }
            const k=winner<0?2:winner===pair.seat?0:1
            report[(['w','l','d'] as const)[k]]++
            const deck=names[pair.seat?pair.second:pair.first]
            ;(report.byDeck[deck]??=[0,0,0])[k]++
            const result=winner<0?'Ничья':'Победа · '+labels[winner]
            send({kind:'progress',phase,n:n+1,total:count,frame:{...frames.at(-1)!,text:result},pair,names:labels,replay:n===count-1?frames:undefined})
            await yieldThread()
            break
          }
          if(performance.now()-last>35){
            last=performance.now()
            send({kind:'progress',phase,n,total:count,frame:step.value,pair,names:labels})
            await yieldThread()
          }
        }
      }
      if(!learn)reports.push(report)
    }
    if(j.mode==='match'){
      await play('Соревнование',parent,j.right,j.count)
      send({kind:'save',reports,games,positions})
      break
    }
    await play('Самоигра · цикл '+(cycle+1),parent,parent,j.count,true)
    const model={id:String(j.id+cycle),model:await train(parent?.model??initial(),memory)}
    seed+=Math.ceil(j.count/2)
    await play('Контроль · тактический ИИ',model,undefined,j.count)
    if(parent)await play('Контроль · предыдущее поколение',model,parent,j.count)
    send({kind:'save',model,reports,games,positions})
    seed+=Math.ceil(j.count/2)
    parent=model
  }
  send({kind:'done'})
}
self.onmessage=({data}:MessageEvent<Job|boolean>)=>{
  if(typeof data==='boolean')paused=data
  else run(data).catch(e=>send({kind:'error',message:String(e)}))
}
