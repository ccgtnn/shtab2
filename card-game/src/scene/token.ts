import { Sprite, Texture } from 'pixi.js'

// The portrait survives all health changes.
export function portrait(image:HTMLImageElement, ally:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=320
  const c=canvas.getContext('2d')!
  c.save()
  c.beginPath()
  c.arc(160,152,136,0,Math.PI*2)
  c.clip()
  const size=Math.min(image.width,image.height)
  c.drawImage(image,(image.width-size)/2,(image.height-size)*.25,size,size,24,16,272,272)
  c.restore()
  c.lineWidth=9
  c.strokeStyle=ally?'#71e6d9':'#f3bd72'
  c.stroke()
  return Texture.from(canvas)
}

// Crop to the badge strip or a single hero health disc. Keys are bounded by fixture health.
const cache=new Map<string,Texture>()
export function stats(ally:boolean,hp:number,hero:boolean){
  const key=(hero?'hero':ally?'ally':'enemy')+hp
  const existing=cache.get(key)
  if(existing)return existing
  const canvas=document.createElement('canvas')
  canvas.width=hero?112:320
  canvas.height=112
  const c=canvas.getContext('2d')!
  c.translate(hero?-202:0,-200)
  c.font='bold 74px Georgia'
  c.textAlign='center'
  for(const [x,color,value] of [[62,'#a2520e',ally?2:1],[258,'#a8263b',hp]] as const){
    if(hero && x===62)continue
    c.beginPath()
    c.arc(x,255,51,0,Math.PI*2)
    c.fillStyle=color
    c.fill()
    c.lineWidth=5
    c.strokeStyle='#efca8d'
    c.stroke()
    c.fillStyle='white'
    c.fillText(String(value),x,279)
  }
  const texture=Texture.from(canvas)
  cache.set(key,texture)
  return texture
}

export function badgeSprite(texture:Texture){
  const badge=new Sprite(texture)
  // Preserve the portrait pivot in cropped coordinates.
  badge.anchor.set(texture.width===112?(160-202)/112:.5,(152-200)/112)
  return badge
}
