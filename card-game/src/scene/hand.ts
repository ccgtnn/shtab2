import {Container,Graphics,Sprite,type Texture} from 'pixi.js'
import type {HandMotion} from '../animation/hand'
import {sparks} from './handEffects'
import type {Card} from '../domain/cards'
import {cardFaces} from './card'
import type {Textures} from '../workshop/render'

export class HandLayer extends Container {
  private faces=new Map<Card,Texture[]>()
  private cards=new Map<number,Sprite>()
  private previews=new Map<number,Sprite>()
  private glow=new Graphics()
  private particles=new Graphics()
  private selected=new Graphics().roundRect(-.5,-.5,1,1,.08).stroke({width:.033,color:0x8fffea})
  private readonly frames:Textures
  constructor(frames:Textures){
    super()
    this.frames=frames
    this.sortableChildren=true
    this.selected.zIndex=1
    this.particles.zIndex=6
    this.glow.zIndex=1.5
    this.addChild(this.selected,this.glow,this.particles)
    this.zIndex=10
  }
  prepare(card:Card,image:HTMLImageElement|HTMLCanvasElement,color:string,legend:boolean){
    if(!this.faces.has(card))this.faces.set(card,cardFaces(card,image,this.frames,color,legend))
  }
  surfaces(card:Card){
    const [mini,full]=this.faces.get(card)!
    return {mini:mini.source.resource,full:full.source.resource}
  }
  draw(motion:HandMotion,playable:(id:number)=>boolean,selection?:number,floating?:number){
    sparks(this.particles,motion)
    this.glow.clear()
    this.selected.visible=false
    for(const [views,sprites,full] of [[motion.views,this.cards,false],[motion.previews,this.previews,true]] as const){
      for(const [id,s] of sprites)if(!views.has(id)){
        s.destroy()
        sprites.delete(id)
      }
      for(const [id,{pose:p,card,to}] of views){
        let sprite=sprites.get(id)
        if(!sprite){
          sprite=this.addChild(new Sprite(this.faces.get(card.card)![full?1:0]))
          sprite.anchor.set(.5)
          sprites.set(id,sprite)
        }
        sprite.visible=id!==floating
        if(!sprite.visible)continue
        sprite.position.set(p.x,p.y)
        const {width,height}=sprite.texture
        sprite.scale.set(Math.min(p.width/width,p.height/height))
        sprite.alpha=p.alpha
        sprite.zIndex=full?7+to.alpha:motion.raised===id?1:0
        if(!full&&motion.hovered===id){
          this.glow.roundRect(p.x-p.width/2,p.y-p.height/2,p.width,p.height,p.width*.08)
            .fill({color:0xffffff,alpha:.16}).stroke({width:2,color:0xffe7ab})
        }
        if(!full&&playable(id)){
          for(const [width,alpha] of [[7,.13],[4,.25],[1.5,.95]]){
            this.glow.roundRect(p.x-p.width*.49,p.y-p.height*.49,p.width*.98,p.height*.98,p.width*.08)
              .stroke({width,color:0x62ff90,alpha:alpha*p.alpha})
          }
        }
        if(!full&&selection===id){
          this.selected.visible=true
          this.selected.position.copyFrom(sprite.position)
          this.selected.scale.set(p.width,p.height)
          this.selected.alpha=p.alpha
        }
      }
    }
  }
}
