export type Box={x:number,y:number,width:number,height:number}

export const rowTransition=300

// Size cards for a full hand, but only reserve occupied rows on phones.
export function handArea(w:number,h:number,phone:boolean,count=10){
  const rows=phone?2:1, columns=10/rows
  const gap=phone?4:7
  const width=Math.max(1,Math.min((w-12-gap*(columns-1))/columns,
    (h*(phone ? .41 : .28)-18-gap*(rows-1))/rows/1.28,112))
  const height=width*1.28
  const baseHeight=phone?Math.max(1,h-2*height-gap-18):undefined
  const occupied=phone?Math.ceil(count/columns):1
  const field=occupied?Math.max(1,h-occupied*height-gap*(occupied-1)-18):h
  return {w,h,columns,gap,width,height,field,baseHeight}
}
export type HandArea=ReturnType<typeof handArea>

export function slots(area:HandArea,count:number):Box[]{
  const {w,h,columns,gap,width,height}=area
  return Array.from({length:count},(_,i)=>{
    const row=Math.floor(i/columns)
    const length=Math.min(columns,count-row*columns)
    return {width,height,x:w/2+(i%columns-(length-1)/2)*(width+gap),
      y:h-9-height/2-(count>columns&&row===0?height+gap:0)}
  })
}

export function enlarged({w,field}:HandArea,x:number):Box{
  const width=Math.max(1,Math.min(274,w-16,(field-20)/1.52))
  const height=width*1.52
  const edge=width/2+8
  return {x:Math.max(edge,Math.min(w-edge,x)),y:field-10-height/2,width,height}
}

// The preview is an overlay in field-local CSS pixels, independent of the rows.
export function besideCursor({w,h}:HandArea,x:number,y:number):Box{
  const gap=12
  const width=Math.max(1,Math.min(300,w-16,(h-16)*348/528))
  const height=width*528/348
  const left=x+gap+width<=w-8?x+gap:x-gap-width
  return {width,height,x:width/2+Math.max(8,Math.min(w-width-8,left)),
    y:height/2+Math.max(8,Math.min(h-height-8,y-gap-height))}
}

// Keep the arena's hand exposed while reading. Touch slides share a fixed centre.
export const captionHeight=38
export function handPreview({w,field}:HandArea,anchor?:{x:number}):Box{
  const width=Math.max(1,Math.min(378,w-16,(field-captionHeight-16)*348/528))
  const height=width*528/348
  let x=w/2
  if(anchor){
    const offset=width/2+12
    if(anchor.x+offset+width/2<=w-8)x=anchor.x+offset
    else if(anchor.x-offset-width/2>=8)x=anchor.x-offset
  }
  return {x,y:(field-captionHeight)/2,width,height}
}
