import { Container, Sprite, Texture } from 'pixi.js'
import { badgeOffset } from './layout'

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

// Shared discs can be scaled independently of their distance from the pivot.
const cache=new Map<string,Texture>()
function disc(value:number,color:string){
  const key=color+value
  const existing=cache.get(key)
  if(existing)return existing
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=112
  const c=canvas.getContext('2d')!
  c.font='bold 74px Georgia'
  c.textAlign='center'
  c.beginPath()
  c.arc(56,56,51,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
  c.lineWidth=5
  c.strokeStyle='#efca8d'
  c.stroke()
  c.fillStyle='white'
  c.fillText(String(value),56,80)
  const texture=Texture.from(canvas)
  cache.set(key,texture)
  return texture
}

export class Badges extends Container {
  private attack?:Sprite
  private health:Sprite
  constructor(ally:boolean,hp:number,hero:boolean){
    super()
    if(!hero){
      this.attack=this.addChild(new Sprite(disc(ally?2:1,'#a2520e')))
      this.attack.anchor.set(.5)
    }
    this.health=this.addChild(new Sprite(disc(hp,'#a8263b')))
    this.health.anchor.set(.5)
  }
  setHealth(hp:number){this.health.texture=disc(hp,'#a8263b')}
  setSize(factor:number){
    if(this.health.scale.x===factor&&this.health.y)return
    const {x,y}=badgeOffset(factor)
    this.health.position.set(x,y)
    this.health.scale.set(factor)
    this.attack?.position.set(-x,y)
    this.attack?.scale.set(factor)
  }
}
