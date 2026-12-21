import {game,type Frame} from './series.ts'
import {train} from './train.ts'
import {initial,type Model} from '../ai/model.ts'
import {title,type Entry,type Report} from '../ai/archive.ts'
import {profiles,pairing,scheduled,trainingSamples} from './schedule.ts'
import {tracks,trainingSeed} from './training.ts'

export type Job={mode:'train'|'match'|'paths',parents:(Entry|undefined)[],seed:number,count:number,budget:number,a:number,b:number,
  left?:Entry,right?:Entry,cycles:number,id:number}
export type EventData={kind:'progress',phase:string,n:number,total:number,frame:Frame,pair:ReturnType<typeof pairing>,names:string[],replay?:Frame[]}
  |{kind:'save',model?:Entry,reports:Report[],games:number,positions:number}
  |{kind:'done'}|{kind:'error',message:string}
const send=(event:EventData)=>self.postMessage(event)
let paused=false
const yieldThread=()=>new Promise(resolve=>setTimeout(resolve,0))
async function run(j:Job){
  let seed=j.seed,id=j.id
  const names=profiles.map(p=>p.name)
  const match=j.mode==='match'
  const queue=match?[{index:j.a,parent:j.left,path:undefined,memory:[]}]:tracks(j.a,j.parents,j.mode==='paths',j.left)
  for(let cycle=0;cycle<(match?1:j.cycles);cycle++)for(const track of queue){
    const {parent,memory,path,index}=track
    if(!match)seed=trainingSeed(seed,j.count)
    const prefix=path?names[index]+' · '+(queue.indexOf(track)+1)+'/'+queue.length+' · ':''

    let games=0,positions=0
    const reports:Report[]=[]
    async function play(phase:string,left:Entry|undefined,right:Entry|undefined,count:number,learn=false){
      phase=prefix+phase
      const report:Report={label:title(left),opponent:title(right),w:0,l:0,d:0,byDeck:{},seed,budget:j.budget,thinking:0,decisions:0}
      for(let n=0;n<count;n++){
        const pinned=!!(path||left?.model.path||right?.model.path)
        const other=path&&!learn&&right?index:j.b
        const pair=scheduled(n,seed,index,other,pinned)
        const rival=pair.seat?pair.first:pair.second
        const opponent=learn&&path?(rival===index?parent:j.parents[rival]):right
        const bots:(Model|null)[]=[left?.model??null,opponent?.model??null]
        const it=game(pair,bots,j.budget)
        const labels=[0,1].map(i=>names[i?pair.second:pair.first]+' · '+title(i===pair.seat?left:opponent))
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
              const own=trainingSamples(samples,path?pair.seat:undefined)
              positions+=own.length
              memory.push(...own)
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
    if(match){
      await play('Соревнование',parent,j.right,j.count)
      send({kind:'save',reports,games,positions})
      break
    }
    await play('Самоигра · цикл '+(cycle+1),parent,parent,j.count,true)
    const model={id:String(id++),model:await train(parent?.model??initial(path),memory)}
    seed+=Math.ceil(j.count/2)
    await play('Контроль · тактический ИИ',model,undefined,j.count)
    if(parent)await play('Контроль · предыдущее поколение',model,parent,j.count)
    send({kind:'save',model,reports,games,positions})
    seed+=Math.ceil(j.count/2)
    track.parent=model
    if(path)j.parents[index]=model
  }
  send({kind:'done'})
}
self.onmessage=({data}:MessageEvent<Job|boolean>)=>{
  if(typeof data==='boolean')paused=data
  else run(data).catch(e=>send({kind:'error',message:String(e)}))
}
