import {Texture} from 'pixi.js'
import type {Card} from '../domain/cards'
import {cardSurface,drawCard,ornament,type Textures} from '../workshop/render'

// Bake both views once per card definition. Spell art may be a decoded FX canvas.
export function cardFaces(card:Card,image:HTMLImageElement|HTMLCanvasElement,
  textures:Textures,color:string,legend:boolean){
  const face={crop:card.profile?.crop,title:card.name,description:card.description,kind:card.kind,cost:card.cost,color,legend,
    attack:card.kind==='creature'?card.attack:0,health:card.kind==='creature'?card.health:0}
  const pattern=card.kind==='spell'?ornament(textures.spell,color):undefined
  return [true,false].map(mini=>{
    const ctx=cardSurface(mini)
    drawCard(ctx,face,image,textures,pattern,mini)
    return Texture.from(ctx.canvas)
  })
}
