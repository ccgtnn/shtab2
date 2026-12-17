import type {Badge} from '../statLayout.ts'
export const marks=['poison','rattle','rebirth','lifesteal'] as const
export type Mark=typeof marks[number]
type Row=Record<Mark,boolean>&Record<`${Mark}Size`|`${Mark}Y`,number>
export function lowerMarks(s:Partial<Row>,rx:number,card:boolean,stats:Badge[]){
  const list=marks.filter(key=>s[key])
  if(!list.length)return []
  // Fit against the actual medallions. For extreme manual offsets let the row
  // extend below the stats, and include that extra space in the slot bounds.
  const minimum=list.length===4?11:15
  for(let cap=37;cap>=minimum;cap--){
    const radii=list.map(k=>Math.min(cap,27*(s[`${k}Size`]??100)/100))
    let left=-radii.reduce((a,b)=>a+b,0)-2*(list.length-1)
    let offset=0
    const row=list.map((key,i)=>{
      const r=radii[i],x=left+r
      left+=2*r+4
      const y=136+(s[`${key}Y`]??0)-(card?0:Math.min(14,Math.max(0,rx-85),58*(x/rx)**2))
      for(const b of stats){
        const distance=Math.max(b.w,b.h)+r+3
        const dy=distance**2-(x-b.x)**2
        if(dy>0)offset=Math.max(offset,b.y+Math.sqrt(dy)-y)
      }
      return {key,x,y,r}
    })
    for(const item of row)item.y+=offset
    if(cap===minimum||row.every(p=>p.y+p.r<=170))return row
  }
  return []
}
