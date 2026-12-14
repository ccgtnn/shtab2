import { Texture } from 'pixi.js'

// Bake static artwork and numbers once per health change, never per frame.
export function portrait(image:HTMLImageElement, ally:boolean, hp:number, hero=false){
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
  return Texture.from(canvas)
}
