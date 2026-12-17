import type {Cue} from './abilityCue.ts'

export type WindMotion={
  windfury:boolean,windSpeed:number,windDirection:'cw'|'ccw',windLeft:'0'|'1'|'2',
  windTempo:number,windBurst:number,freeze:boolean,silence:string,state:string
}
export function windAngle(s:WindMotion,time:number,index:number){
  return Math.PI*(time*s.windSpeed/100*(s.windDirection==='cw'?1:-1)+index-.25)
}

export type LiveWind={left:number,start:number}
function reaction(s:WindMotion,left:number,age:number,playing:boolean){
  const burst=left===2?0:Math.max(0,1-age/.5)
  const pulse=left&&age>0&&age<.82?Math.sin(Math.PI*age/.82)**2*s.windBurst/100:0
  return {left,burst,pulse,playing:playing||!!left&&s.windSpeed>0}
}

export function windFrame(s:WindMotion,now:number,cue?:Cue|LiveWind){
  if(cue&&'left' in cue){
    const age=Math.max(0,now-cue.start)*s.windTempo/100
    return reaction(s,cue.left,age,age<.82)
  }
  const stopped=!s.windfury||s.freeze||s.silence!=='off'||s.state==='spent'||s.state==='tired'
  const elapsed=cue?Math.max(0,now-cue.start)*s.windTempo/100:0
  const t=cue?.loop?elapsed%5.4:elapsed
  const demo=cue&&t<5.4&&!stopped
  const left=stopped?0:!demo?Number(s.windLeft):t<.85||t>=3.85?2:t<2.4?1:0
  const age=t-(left===2?3.85:left===1?.85:2.4)
  return reaction(s,left,demo?age:Infinity,!!demo)
}
