import {activeTimer,dayWindow,elapsed,type OccurrenceKey,type Segment} from '../modules/tasks'

export const keyOf = (key:OccurrenceKey)=>key.taskId+key.origin

// Cache closed work and date boundaries. Only the open segment changes between ticks.
export function weeklyTime(log:readonly Segment[],from:string,through:string) {
  const bounds=new Map<string,[number,number]>()
  const totals=new Map<string,number>()
  const active=activeTimer(log)
  let total:number|null=null
  for(const s of log){
    if(!bounds.has(s.zone)) bounds.set(s.zone,[dayWindow(from,s.zone)[0],dayWindow(through,s.zone)[1]])
    const window=bounds.get(s.zone)!
    if(s.end===null)continue
    const ms=elapsed(s,s.end,window)
    if(ms)totals.set(keyOf(s),(totals.get(keyOf(s))??0)+ms)
    if(ms || (s.start>=window[0] && s.start<window[1]))total=(total??0)+ms
  }
  function at(now:number):number|null
  function at(now:number,row:OccurrenceKey):number
  function at(now:number,row?:OccurrenceKey){
    const value=row ? totals.get(keyOf(row))??0 : total
    if(!active || (row && keyOf(row)!==keyOf(active)))return value
    const window=bounds.get(active.zone)!
    if(active.start>=window[1] || Math.max(now,active.start)<window[0])return value
    return (value??0)+elapsed(active,now,window)
  }
  return at
}
