import {Container,Graphics,Sprite,type Texture} from 'pixi.js'
import type {HandMotion} from '../animation/hand'
import {sparks} from './handEffects'
import type {Card,CardSpell} from '../domain/cards'
import {cardFace} from './card'

export class HandLayer extends Container {
  private faces=new Map<Card,Texture[]>()
  private cards=new Map<number,Sprite>()
  private previews=new Map<number,Sprite>()
  private glow=new Graphics()
  private particles=new Graphics()
  private selected=new Graphics().roundRect(-.5,-.5,1,1,.08).stroke({width:.033,color:0x8fffea})
  constructor(){
    super()
    this.sortableChildren=true
    this.selected.zIndex=1
    this.particles.zIndex=6
    this.glow.zIndex=1.5
    this.addChild(this.selected,this.glow,this.particles)
    this.zIndex=10
  }
  prepare(card:Card,image:HTMLImageElement|HTMLCanvasElement){
    if(!this.faces.has(card))this.faces.set(card,[cardFace(card,image,false),cardFace(card,image,true)])
  }
  draw(motion:HandMotion,playable:(id:number)=>CardSpell|undefined,selection?:number){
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
        sprite.position.set(p.x,p.y)
        sprite.width=p.width
        sprite.height=p.height
        sprite.alpha=p.alpha
        sprite.zIndex=full?2+to.alpha:motion.raised===id?1:0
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
