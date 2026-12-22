import type {Box} from './handLayout.ts'

// Reserve the lift inside each original row, including a full two-row hand.
export function shelfSlots(slots:Box[]){
  return slots.map(p=>{
    const lift=Math.min(22,p.height*.125)
    return {...p,width:p.width*(1-lift/p.height),height:p.height-lift,y:p.y+lift/2-3}
  })
}
export const raisedY=(p:Box)=>p.y-Math.min(22,p.height/7)
export function shelfRows(cards:readonly Box[],width:number){
  const rows:{left:number,right:number,y:number,rim:number,bottom:number}[]=[]
  for(const p of cards){
    const pad=Math.min(56,p.width*.42)
    const right=Math.min(width-1,p.x+p.width/2+pad)
    const row=rows.at(-1)
    if(row?.y===p.y)row.right=right
    else rows.push({left:Math.max(1,p.x-p.width/2-pad),right,y:p.y,
      rim:p.y-p.height/2-(p.y-raisedY(p))*.36,bottom:p.y+p.height/2+7})
  }
  return rows
}
