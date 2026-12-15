import {healthColor} from './statLayout.ts'
import {arenaPortrait,arenaDisc} from './tokenCanvas'
import { Container, Sprite, Texture } from 'pixi.js'
import { badgeOffset } from './layout'

// The portrait survives all health changes.
export function portrait(image:HTMLImageElement, ally:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=320
  const c=canvas.getContext('2d')!
  arenaPortrait(c,image,ally)
  return Texture.from(canvas)
}

// Shared discs can be scaled independently of their distance from the pivot.
const cache=new Map<string,Texture>()
function disc(value:number,color:string,ink='#ffffff'){
  const key=color+ink+value
  const existing=cache.get(key)
  if(existing)return existing
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=112
  const c=canvas.getContext('2d')!
  arenaDisc(c,value,color,undefined,ink)
  const texture=Texture.from(canvas)
  cache.set(key,texture)
  return texture
}

export class Badges extends Container {
  private attack?:Sprite
  private health:Sprite
  constructor(attack:number,private hp:number,private baseHP:number,hero:boolean){
    super()
    if(!hero){
      this.attack=this.addChild(new Sprite(disc(attack,'#a2520e')))
      this.attack.anchor.set(.5)
    }
    this.health=this.addChild(new Sprite(disc(hp,'#a8263b',healthColor(hp,baseHP))))
    this.health.anchor.set(.5)
  }
  setHealth(hp:number,baseHP:number){
    if(this.hp===hp&&this.baseHP===baseHP)return
    this.hp=hp
    this.baseHP=baseHP
    this.health.texture=disc(hp,'#a8263b',healthColor(hp,baseHP))
  }
  setSize(factor:number){
    if(this.health.scale.x===factor&&this.health.y)return
    const {x,y}=badgeOffset(factor)
    this.health.position.set(x,y)
    this.health.scale.set(factor)
    this.attack?.position.set(-x,y)
    this.attack?.scale.set(factor)
  }
}
