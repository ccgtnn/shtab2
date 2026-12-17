export function healthColor(hp:number,baseHP:number){
  return hp<baseHP?'#ff5252':hp>baseHP?'#62ff91':'#ffffff'
}

export type Stats={enhanced?:boolean,hp:number,baseHP:number,attack:number,armor:number,icons:number,shield:number,
  digits:number,x:number,y:number,ax:number,ay:number}
export type Badge={kind:'hp'|'attack'|'armor',value:number,x:number,y:number,w:number,h:number}

// Half extents in the arena's 320-unit portrait coordinates, relative to the pivot.
export function badges(s:Stats){
  const result:Badge[]=[]
  const r=43*s.icons/100
  for(const kind of ['hp','attack'] as const){
    if(kind==='attack'&&!s.attack)continue
    result.push({kind,value:s[kind],x:(kind==='hp'?1:-1)*(102+s.x),y:104+s.y,w:r,h:r})
  }
  if(s.armor){
    const h=43*s.shield/100
    const w=h*(s.armor>=100?1.24:.94)
    const hp=result[0]
    // Follow the health disc, keeping the wide shield clear of the face.
    const x=Math.max(66+w,hp.x+24+s.ax)
    const y=hp.y-r-h-(19-s.ay)
    result.push({kind:'armor',value:s.armor,x,y,h,w})
  }
  return result
}

type Ink=Pick<TextMetrics,'actualBoundingBoxLeft'|'actualBoundingBoxRight'|'actualBoundingBoxAscent'|'actualBoundingBoxDescent'>
export function fitInk(m:Ink,width:number,height:number){
  const {actualBoundingBoxLeft:l,actualBoundingBoxRight:r,actualBoundingBoxAscent:a,actualBoundingBoxDescent:d}=m
  return {scale:Math.min(width/(l+r),height/(a+d)),x:(l-r)/2,y:(a-d)/2}
}
