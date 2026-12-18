// Shared by arena textures and static workshop previews.
type Context=CanvasRenderingContext2D
export function paintFace(c:Context,image:HTMLImageElement|HTMLCanvasElement){
  c.save()
  c.beginPath()
  c.arc(160,152,136,0,Math.PI*2)
  c.clip()
  const size=Math.min(image.width,image.height)
  c.drawImage(image,(image.width-size)/2,(image.height-size)*.25,size,size,24,16,272,272)
  c.restore()
}

export function arenaPortrait(c:Context,image:HTMLImageElement|HTMLCanvasElement,ally:boolean){
  paintFace(c,image)
  c.lineWidth=9
  c.strokeStyle=ally?'#71e6d9':'#f3bd72'
  c.stroke()
}

export function discBase(c:Context,color:string){
  c.font='bold 74px Georgia'
  c.textAlign='center'
  c.beginPath()
  c.arc(56,56,51,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
  c.lineWidth=5
  c.strokeStyle='#efca8d'
  c.stroke()
}

export function arenaDisc(c:Context,value:number,color:string,maxWidth?:number,ink='#ffffff'){
  discBase(c,color)
  c.fillStyle=ink
  if(ink!=='#ffffff'){
    c.lineJoin='round'
    c.lineWidth=7
    c.strokeStyle='#180e16'
    if(ink==='#ff5252'){
      c.strokeStyle='#050107'
      c.shadowColor='#000'
      c.shadowBlur=4
    }
    if(maxWidth)c.strokeText(String(value),56,80,maxWidth)
    else c.strokeText(String(value),56,80)
    c.shadowBlur=0
  }
  if(maxWidth)c.fillText(String(value),56,80,maxWidth)
  else c.fillText(String(value),56,80)
}
