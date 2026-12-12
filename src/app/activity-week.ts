import {activeTimer,dayWindow,elapsed,type Segment} from '../modules/tasks'

// Cache closed work and date boundaries. Only the open segment changes between ticks.
export function weeklyTime(log:readonly Segment[],from:string,through:string) {
  const bounds=new Map<string,[number,number]>()
  const active=activeTimer(log)
  let total:number|null=null
  for(const s of log){
    if(!bounds.has(s.zone)) bounds.set(s.zone,[dayWindow(from,s.zone)[0],dayWindow(through,s.zone)[1]])
    const window=bounds.get(s.zone)!
    if(s.end===null)continue
    const ms=elapsed(s,s.end,window)
    if(ms || (s.start>=window[0] && s.start<window[1]))total=(total??0)+ms
  }
  return (now:number)=>{
    if(!active)return total
    const window=bounds.get(active.zone)!
    if(active.start>=window[1] || Math.max(now,active.start)<window[0])return total
    return (total??0)+elapsed(active,now,window)
  }
}
