import {recipeText} from '../domain/effects/runtime.ts'
import {tint} from '../domain/factions.ts'
import {silenceArt} from '../arena/silenceArt.ts'
import {stormCards} from '../arena/storm.ts'
import {cloudPlates} from '../scene/cloudPlates.ts'
import {cardText} from '../arena/inspect.ts'
import {spellText} from '../domain/spellCards.ts'
import type {Card,CardInstance} from '../domain/cards.ts'
import {loadFrames,cardSurface,drawCard,ornament,colors,type Face} from '../workshop/render.ts'
import {mobileAppearance} from '../arena/appearance.ts'
import {artIds,artPath} from '../domain/gallery.ts'
import {portraits} from '../domain/edits.ts'

export function cardColor(card:Card){
  return card.profile?.manualColor||!card.faction?colors[card.profile?.color??'Бирюзовый']:tint(card)
}
function image(file:string){
  const img=new Image()
  img.src=import.meta.env.BASE_URL+'art/'+file
  return img
}
export async function load(file:string){
  const img=image(file)
  await img.decode()
  return img
}
export async function cardArt(){
  const textures=await loadFrames(load)
  const pictures=new Map<string,HTMLImageElement>(await Promise.all(portraits.map(async name=>[name,await load(name+'.webp')] as const)))
  const fire=await load('fire/fire-core.jpg')
  const [burst,trail]=await Promise.all([load('fire/fire-burst.jpg'),load('fire/fire-trail.jpg')])
  const [rock,flash,orb,ring,streak]=await Promise.all([load('fire/meteor-rock.webp'),
    ...['flash','orb','ring','streak'].map(key=>load('lightning/lightning-'+key+'.jpg'))])
  pictures.set('placeholder',orb)
  const clouds=cloudPlates()
  const style=mobileAppearance()
  const art={silence:orb,fireball:fire,spark:flash,chain:orb,meteor:rock,bolt:streak,judgment:ring,tempest:flash}
  function thumbnail(id:string){
    if(!pictures.has(id)&&artIds.has(id))pictures.set(id,image(artPath(id)))
    return pictures.get(id)??art[id as keyof typeof art]
  }
  const illustrations=stormCards(clouds,streak,orb,ring,flash)
  const patterns=new Map<string,HTMLCanvasElement>()
  let seal:HTMLCanvasElement|undefined
  function surfaceFor(card:Card,i=0){
    const sample=card.kind==='spell'?card:undefined
    const id=card.art
    const image=thumbnail(id)
    const face:Face={crop:card.profile?.crop,rarity:card.rarity,title:card.name,tribe:card.kind==='creature'?card.tribe:undefined,description:cardText(card,true),
      badges:card.kind==='creature'&&card.abilities?{style:style.unit,effects:card.abilities}:undefined,
      legend:!!(card.rarity==='legendary'||card.kind==='creature'&&card.legend||card.profile?.gold),kind:card.kind,
      color:cardColor(card),
      cost:card.cost,attack:card.kind==='spell'?0:card.attack,health:card.kind==='creature'?card.health:card.kind==='weapon'?card.durability:0}
    const key=face.kind+face.color
    if(card.kind!=='creature'&&!patterns.has(key))patterns.set(key,ornament(textures[card.kind],face.color))
    const pattern=patterns.get(key)
    function render(mini:boolean,bonus=0,cost=face.cost){
      const illustration=id==='silence'?(seal??=silenceArt(style.unit,orb,ring)):
        id==='bolt'||id==='judgment'||id==='tempest'?illustrations[id]!:image
      const ctx=cardSurface(mini)
      const description=sample?.recipe?recipeText(sample.recipe,bonus):
        sample&&bonus?spellText(sample.spell,bonus,sample.damage):face.description
      const printed={...face,cost,description,discounted:cost<face.cost,increased:cost>face.cost}
      drawCard(ctx,printed,illustration,textures,pattern,mini)
      return ctx.canvas
    }
    const instance:CardInstance={id:i+1,card}
    let small:HTMLCanvasElement|undefined
    let miniCost=face.cost,fullCost=face.cost
    function mini(cost=face.cost){
      if(!small||miniCost!==cost){
        const next=render(true,0,cost)
        small?.replaceWith(next)
        small=next
        miniCost=cost
      }
      return small
    }
    let full:HTMLCanvasElement|undefined
    let printedBonus=0
    function preview(bonus=0,cost=face.cost){
      if(sample&&printedBonus!==bonus||cost!==fullCost){release();printedBonus=bonus;fullCost=cost}
      return full??=render(false,bonus,cost)
    }
    function release(){full?.remove();full=undefined}
    return {instance,pricedMini:mini,get mini(){return mini()},preview,release,legend:face.legend,
      source:{get mini(){return mini(miniCost)},get full(){return preview(0,miniCost)},get gold(){return preview(0,miniCost)},color:face.color,image}}
  }
  return {surfaceFor,thumbnail,pictures,textures,style,fire,burst,trail,rock,orb,flash,ring,clouds,streak}
}
export type CardArt=Awaited<ReturnType<typeof cardArt>>
