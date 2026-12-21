import {rollouts} from './rollouts.ts'
import {experiment,type Peeks} from './matchPeek.ts'
import {learn,type Case} from './lessons.ts'
import {newReview,reviewGame} from './review.ts'
import type {Review} from '../ai/replay.ts'
import {controlBudget,drawBlock,qualify} from './selection.ts'
import {league} from './league.ts'
import {game,type Frame} from './series.ts'
import {train,priorityReport} from './train.ts'
import {initial} from '../ai/model.ts'
import {title,type Entry,type Report,type Selection,type League} from '../ai/archive.ts'
import {profiles,pairing,scheduled,trainingSamples} from './schedule.ts'
import {tracks,trainingSeed} from './training.ts'

export type Job={decisions?:boolean,rollout?:boolean,priority?:boolean,peeks?:Peeks,cases:Case[][],review:boolean,used:number[],mode:'league'|'qualify'|'train'|'match'|'paths',parents:(Entry|undefined)[],seed:number,count:number,budget:number,a:number,b:number,
  left?:Entry,right?:Entry,cycles:number,id:number}
export type EventData={kind:'progress',phase:string,n:number,total:number,frame:Frame,pair:ReturnType<typeof pairing>,names:string[],replay?:Frame[]}
  |{kind:'pairs',count:number,priority?:ReturnType<typeof priorityReport>,stats?:{checked:number,changed:number,improved:number}}
  |{kind:'rollout',game:number,total:number}
  |{kind:'exhibition',summary:string}
  |{kind:'table',result:League}
  |{kind:'lessons',profile:string}
  |{kind:'review',game:number,total:number}
  |{kind:'save',review?:Review,result?:League,selection?:Selection,nextSeed?:number,model?:Entry,reports:Report[],games:number,positions:number}
  |{kind:'done'}|{kind:'error',message:string}
const send=(event:EventData)=>self.postMessage(event)
let paused=false
const yieldThread=()=>new Promise(resolve=>setTimeout(resolve,0))
// Post-game analysis must remain interruptible without changing the replay.
async function analyze<T>(work:Generator<void,T>){
  let last=performance.now(),step=work.next()
  while(!step.done){
    if(performance.now()-last>40){
      await yieldThread()
      while(paused)await new Promise(resolve=>setTimeout(resolve,60))
      last=performance.now()
    }
    step=work.next()
  }
  return step.value
}
async function simulate(pair:ReturnType<typeof pairing>,seats:(Entry|undefined)[],budget:number,phase:string,n:number,total:number,peeks?:Peeks,compare?:'own'|'both'){
  const labels=[pair.first,pair.second].map((id,i)=>(peeks?(i===pair.seat?'А · ':'Б · '):'')+profiles[id].name+' · '+title(seats[i]))
  const bots=[pair.seat,1-pair.seat].map(i=>seats[i]?.model??null)
  const it=game(pair,bots,budget,peeks,compare)
  let last=-Infinity
  for(;;){
    while(paused)await new Promise(resolve=>setTimeout(resolve,60))
    const step=it.next()
    if(step.done){
      const {winner,frames}=step.value
      const text=winner<0?'Ничья':'Победа · '+labels[winner]
      send({kind:'progress',phase,n:n+1,total,frame:{...frames.at(-1)!,text},pair,names:labels,replay:n===total-1?frames:undefined})
      await yieldThread()
      return step.value
    }
    if(performance.now()-last>35){
      last=performance.now()
      send({kind:'progress',phase,n,total,frame:step.value,pair,names:labels})
      await yieldThread()
    }
  }
}
async function run(j:Job){
  if(j.mode==='league'){
    const total=profiles.length*(profiles.length-1)
    const result=await league(j.seed,j.budget,j.parents,async(pair,first,second,n)=>{
      const phase='Турнир · тур '+(1+Math.floor(n/profiles.length))
      return (await simulate(pair,[first,second],j.budget,phase,n,total)).winner
    },result=>send({kind:'table',result}))
    send({kind:'save',result,games:total,positions:0,reports:[]})
    return send({kind:'done'})
  }
  let seed=j.seed,id=j.id
  const names=profiles.map(p=>p.name)
  const peeks=experiment(j.mode,j.peeks)
  const match=j.mode==='match',check=j.mode==='qualify'
  const used=new Set(j.used)
  const queue=match?[{index:j.a,parent:j.left,path:undefined,memory:[]}]:tracks(j.a,j.parents,j.mode==='paths'||check,j.left)
  // Candidate weights can keep learning without taking the champion's seat.
  const weights=queue.map(t=>t.parent?.model)
  for(let cycle=0;cycle<(match||check?1:j.cycles);cycle++)for(const track of queue){
    const {parent,memory,path,index}=track
    const slot=queue.indexOf(track)
    if(!match&&!check)seed=trainingSeed(seed,j.count)
    const prefix=path?names[index]+' · '+(slot+1)+'/'+queue.length+' · ':''

    let games=0,positions=0
    const stats=j.decisions&&j.rollout?{checked:0,changed:0,improved:0}:undefined
    const reports:Report[]=[]
    const review=match&&!peeks&&j.review?newReview(title(parent),title(j.right),seed,j.budget):undefined
    async function play(phase:string,left:Entry|undefined,right:Entry|undefined,count:number,learn=false,start=seed,control=false){
      const budget=control?controlBudget:j.budget
      const scores:number[]=[]
      phase=prefix+phase
      const report:Report={label:title(left),opponent:title(right),w:0,l:0,d:0,byDeck:{},seed:start,budget,thinking:0,decisions:0}
      for(let n=0;n<count;n++){
        const pinned=!!(path||left?.model.path||right?.model.path)
        const other=control?-1:j.b
        const pair=scheduled(n,start,index,other,pinned)
        const rival=pair.seat?pair.first:pair.second
        const opponent=learn&&path?(rival===index?parent:j.parents[rival]):right
        const seats=pair.seat?[opponent,left]:[left,opponent]
        const compare=learn&&j.decisions&&!stats?(path?'own':'both'):undefined
        const outcome=await simulate(pair,seats,budget,phase,n,count,peeks,compare)
        if(learn&&stats&&!peeks){
          send({kind:'rollout',game:n+1,total:count})
          const replay=rollouts(outcome,seats.map(e=>e?.model??null),budget,path?pair.seat:undefined)
          const result=await analyze(replay)
          stats.checked+=result.checked
          stats.changed+=result.changed
          stats.improved+=result.improved
        }
        if(review){
          send({kind:'review',game:n+1,total:count})
          await analyze(reviewGame(review,outcome.record,pair.seat))
        }
        report.thinking+=outcome.thinking
        report.decisions+=outcome.decisions
        games++
        if(learn){
          const own=trainingSamples(outcome.samples,path?pair.seat:undefined)
          positions+=own.length
          memory.push(...own)
          if(memory.length>4096)memory.splice(0,memory.length-4096)
        }
        const k=outcome.winner<0?2:outcome.winner===pair.seat?0:1
        report[(['w','l','d'] as const)[k]]++
        scores.push([1,0,.5][k])
        const deck=names[pair.seat?pair.second:pair.first]
        ;(report.byDeck[deck]??=[0,0,0])[k]++
      }
      if(!learn)reports.push(report)
      return scores
    }
    if(match){
      await play(peeks?'Показательная серия':'Соревнование',parent,j.right,j.count)
      if(peeks){
        const {w,l,d}=reports[0]
        const labels=peeks.map(({percent,memory})=>percent?percent+'%'+(memory?' с памятью':''):'без подсмотра')
        send({kind:'exhibition',summary:'Показательная серия · А '+labels[0]+' — Б '+labels[1]+
          '. Победы А — '+w+', Б — '+l+', ничьи — '+d+'. Код '+seed+'.'})
      }else send({kind:'save',review,reports,games,positions})
      break
    }
    const select=(entry:Entry)=>qualify(entry,j.parents[index],drawBlock(used),
      (label,bot,count,start)=>play(label,bot,undefined,count,false,start,true))
    if(check){
      const selection=await select(parent!)
      send({kind:'save',selection,reports,games,positions})
      break
    }
    await play('Самоигра · цикл '+(cycle+1),parent,parent,j.count,true)
    const previous=weights[slot]??initial(path)
    const priority=!!stats&&!!j.priority
    const trained=await train(previous,memory,priority)
    if(j.decisions)send({kind:'pairs',stats,count:memory.filter(s=>s.pair).length,
      priority:priority?priorityReport(previous,trained,memory):undefined})
    const cases=path?j.cases[index]??[]:[]
    if(cases.length)send({kind:'lessons',profile:names[index]})
    const lesson=learn(trained,cases)
    const model={id:String(id++),model:lesson.model}
    weights[slot]=model.model
    seed+=Math.ceil(j.count/2)
    if(path){
      const selection=await select(model)
      if(lesson.progress)selection.lessons=lesson.progress
      if(selection.promoted)j.parents[index]=model
      track.parent=j.parents[index]
      send({kind:'save',model,selection,reports,games,positions,nextSeed:seed})
    }else{
      await play('Контроль · тактический ИИ',model,undefined,j.count)
      if(parent)await play('Контроль · предыдущее поколение',model,parent,j.count)
      seed+=Math.ceil(j.count/2)
      send({kind:'save',model,reports,games,positions,nextSeed:seed})
      track.parent=model
    }
  }
  send({kind:'done'})
}
self.onmessage=({data}:MessageEvent<Job|boolean>)=>{
  if(typeof data==='boolean')paused=data
  else run(data).catch(e=>send({kind:'error',message:String(e)}))
}
