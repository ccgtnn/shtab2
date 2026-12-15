import {Texture} from 'pixi.js'
import type {Card} from '../domain/cards'

type Art=HTMLImageElement|HTMLCanvasElement

// Paint each face once. All coordinates below are in a 300-unit frame.
export function cardFace(card:Card,image:Art,full:boolean){
  const canvas=document.createElement('canvas')
  const h=full?456:384
  canvas.width=full?600:300
  canvas.height=full?h*2:h
  const c=canvas.getContext('2d')!
  if(full)c.scale(2,2)
  const gold=c.createLinearGradient(0,0,260,h)
  for(const [at,color] of [[0,'#b47835'],[.22,'#fff1ae'],[.52,'#9f5c23'],[.84,'#ffdc83'],[1,'#b57834']] as const)
    gold.addColorStop(at,color)
  function frame(inset:number,bottom:number){
    c.beginPath()
    c.roundRect(inset,inset,300-2*inset,bottom-inset,22)
  }
  frame(10,h-12)
  c.shadowColor='#05030be0'
  c.shadowBlur=10
  c.shadowOffsetY=5
  c.fillStyle='#16101c'
  c.fill()
  c.shadowColor='transparent'
  c.lineWidth=full?4:7
  c.strokeStyle=gold
  c.stroke()
  const bottom=full?288:h-21
  frame(18,bottom)
  c.save()
  c.clip()
  const scale=Math.max(264/image.width,(bottom-18)/image.height)
  const w=image.width*scale, height=image.height*scale
  c.fillStyle='#090920'
  c.fill()
  c.drawImage(image,150-w/2,18+(bottom-18-height)*.25,w,height)
  if(full){
    c.fillStyle='#080716c9'
    c.fillRect(18,18,264,bottom-18)
    const fit=Math.min(264/image.width,(bottom-18)/image.height)
    const fw=image.width*fit,fh=image.height*fit
    c.drawImage(image,150-fw/2,(bottom+18-fh)/2,fw,fh)
  }
  c.restore()
  c.lineWidth=2
  c.stroke()
  c.textAlign='center'
  c.textBaseline='middle'
  if(full){
    c.font='bold 26px Georgia, serif'
    c.fillStyle='#ffe6ac'
    c.fillText(card.name,150,312,256)
    c.fillStyle=gold
    c.fillRect(62,331,176,1.5)
    c.font='21px system-ui'
    c.fillStyle='#fff2d9'
    let line='',y=352
    for(const word of card.description.split(' ')){
      const next=line?line+' '+word:word
      if(c.measureText(next).width>252){
        c.fillText(line,150,y)
        y+=24
        line=word
      }else line=next
    }
    c.fillText(line,150,y,252)
  }
  function gem(x:number,y:number,value:number,color?:string){
    const r=full?29:53
    c.beginPath()
    if(color){
      c.arc(x,y,r,0,2*Math.PI)
      c.fillStyle=color
    }else{
      for(const [dx,dy] of [[0,-1],[.87,-.53],[.85,.53],[0,1],[-.85,.53],[-.87,-.53]])
        c.lineTo(x+r*dx,y+r*dy)
      c.closePath()
      const sapphire=c.createLinearGradient(x-r,y-r,x+r,y+r)
      sapphire.addColorStop(0,'#afffff')
      sapphire.addColorStop(.38,'#1587ea')
      sapphire.addColorStop(.7,'#1637ac')
      sapphire.addColorStop(1,'#60f2ff')
      c.fillStyle=sapphire
    }
    c.fill()
    c.strokeStyle='#f8d899'
    c.lineWidth=full?3:6
    c.stroke()
    c.font='bold '+(full?41:78)+'px Georgia, serif'
    c.fillStyle='white'
    c.strokeStyle='#09051ba8'
    c.strokeText(String(value),x,y+3)
    c.fillText(String(value),x,y+3)
  }
  const margin=full?42:61
  gem(margin,margin,card.cost)
  if(card.kind==='creature'){
    gem(margin,h-margin,card.attack,'#a2520e')
    gem(300-margin,h-margin,card.health,'#a8263b')
  }
  return Texture.from(canvas)
}
