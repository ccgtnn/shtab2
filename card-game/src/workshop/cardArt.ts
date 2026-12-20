import {flameArt} from '../scene/creature/rebirth.ts'
import {artUrl} from '../workshop/artUrl.ts'
import {recipeText} from '../domain/effects/runtime.ts'
import {tint} from '../domain/factions.ts'
import {silenceArt} from './silenceArt.ts'
import {stormCards} from './stormCards.ts'
import {cloudPlates} from '../scene/cloudPlates.ts'
import {cardText} from './cardText.ts'
import {spellText} from '../domain/spellCards.ts'
import type {Card,CardInstance} from '../domain/cards.ts'
import {loadFrames,cardSurface,drawCard,ornament,colors,type Face} from '../workshop/render.ts'
import {mobileAppearance} from './appearance.ts'
import {artIds,artPath} from '../domain/gallery.ts'
import {portraits} from '../domain/edits.ts'

export function goldFrame(card:Card){
  return !!(card.rarity==='legendary'||card.kind==='creature'&&card.legend||card.profile?.gold)
}
export function cardColor(card:Card){
  return card.profile?.manualColor||!card.faction?colors[card.profile?.color??'Бирюзовый']:tint(card)
}
function image(file:string){
  const img=new Image()
  img.src=artUrl(file)
  return img
}
export async function load(file:string){
  const img=image(file)
  await img.decode()
  return img
}
export async function cardArt(handText=false){
  const [textures,faces,fire,burst,trail,rock,flash,orb,ring,streak]=await Promise.all([
    loadFrames(load),
    Promise.all(portraits.map(async name=>[name,await load(name+'.webp')] as const)),
    load('fire/fire-core.jpg'),load('fire/fire-burst.jpg'),load('fire/fire-trail.jpg'),
    load('fire/meteor-rock.webp'),load('lightning/lightning-flash.jpg'),load('lightning/lightning-orb.jpg'),
    load('lightning/lightning-ring.jpg'),load('lightning/lightning-streak.jpg')
  ])
  const pictures=new Map<string,HTMLImageElement>(faces)
  pictures.set('placeholder',orb)
  const flames=flameArt(new Map([['fire-trail',trail],['fire-burst',burst]]))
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
    const face:Face={faction:card.faction,school:card.school,crop:card.profile?.crop,rarity:card.rarity,title:card.name,tribe:card.kind==='creature'?card.tribe:undefined,description:cardText(card,true),
      badges:card.kind==='creature'&&card.abilities?{style:style.unit,effects:card.abilities}:undefined,
      legend:goldFrame(card),kind:card.kind,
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
      drawCard(ctx,printed,illustration,textures,pattern,mini&&handText?'hand':mini)
      return ctx.canvas
    }
    const instance:CardInstance={id:i+1,card}
    let small:HTMLCanvasElement|undefined
    let miniCost=face.cost,fullCost=face.cost,miniBonus=0
    function mini(cost=face.cost,bonus=0){
      if(!small||miniCost!==cost||sample&&miniBonus!==bonus){
        const next=render(true,bonus,cost)
        miniBonus=bonus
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
      source:{get mini(){return mini(miniCost,miniBonus)},get full(){return preview(0,miniCost)},get gold(){return preview(0,miniCost)},color:face.color,image}}
  }
  return {flames,surfaceFor,thumbnail,pictures,textures,style,fire,burst,trail,rock,orb,flash,ring,clouds,streak}
}
export type CardArt=Awaited<ReturnType<typeof cardArt>>
