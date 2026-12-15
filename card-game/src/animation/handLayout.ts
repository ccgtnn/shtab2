export type Box={x:number,y:number,width:number,height:number}

// Reserve both rows even at five cards so a draw cannot interrupt combat.
export function handArea(w:number,h:number,phone:boolean){
  const rows=phone?2:1, columns=10/rows
  const gap=phone?4:7
  const width=Math.max(1,Math.min((w-12-gap*(columns-1))/columns,
    (h*(phone ? .41 : .28)-18-gap*(rows-1))/rows/1.28,112))
  const height=width*1.28
  const field=Math.max(1,h-rows*height-gap*(rows-1)-18)
  return {w,h,columns,gap,width,height,field}
}
export type HandArea=ReturnType<typeof handArea>

export function slots(area:HandArea,count:number):Box[]{
  const {w,h,field,columns,gap,width,height}=area
  return Array.from({length:count},(_,i)=>{
    const row=Math.floor(i/columns)
    const length=Math.min(columns,count-row*columns)
    return {width,height,x:w/2+(i%columns-(length-1)/2)*(width+gap),
      y:(h+field)/2+(count>columns?row-.5:0)*(height+gap)}
  })
}

export function enlarged({w,field}:HandArea,x:number):Box{
  const width=Math.max(1,Math.min(274,w-16,(field-20)/1.52))
  const height=width*1.52
  const edge=width/2+8
  return {x:Math.max(edge,Math.min(w-edge,x)),y:field-10-height/2,width,height}
}
