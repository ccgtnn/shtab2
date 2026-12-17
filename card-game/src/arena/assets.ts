import {windLayer} from '../scene/creature/wind.ts'
import {windPreset} from '../scene/creature/windPreset.ts'
import {windChange} from './wind.ts'
import {flameArt} from '../scene/creature/rebirth.ts'
import {poisonFill,poisonLayer} from '../scene/creature/poison.ts'
import type {Demos} from '../scene/states/model.ts'
import type {CreatureState} from '../domain/creatureStates.ts'
import {unitArt,lineup} from './strike.ts'
import {silenceArt} from './silenceArt.ts'
import {stormCards} from './storm.ts'
import {cloudPlates} from '../scene/cloudPlates.ts'
import {abilities} from './inspect.ts'
import {spellText} from './spells.ts'
import {catalog} from './catalog.ts'
import type {Arena} from '../animation/arena.ts'
import type {Turn} from '../scene/creature/turn.ts'
import type {CardInstance,Creature} from '../domain/cards.ts'
import {loadFrames,cardSurface,drawCard,ornament,colors,type Face} from '../workshop/render.ts'
import {mobileAppearance} from './appearance.ts'
import {places} from '../scene/creature/marks.ts'
import {smallBoost} from '../scene/creature/flow.ts'
import {faces} from '../creatures/settings.ts'
import {frameRadius} from '../heroes/markers.ts'
import {stateLayer} from '../scene/states/index.ts'
import {drawHero} from '../heroes/render.ts'
import {surface} from '../scene/creature/render.ts'
import {layerCache} from '../scene/creature/cache.ts'

async function load(file:string){
  const img=new Image()
  img.src=import.meta.env.BASE_URL+'art/'+file
  await img.decode()
  return img
}
export async function assets(){
  const textures=await loadFrames(load)
  const pictures=new Map(await Promise.all([...lineup,'serafina','irga'].map(async name=>[name,await load(name+'.webp')] as const)))
  const [fire,burst,trail]=await Promise.all(['core','burst','trail'].map(key=>load('fire/fire-'+key+'.jpg')))
  const flames=flameArt(new Map([['fire-trail',trail],['fire-burst',burst]]))
  const [rock,flash,orb,ring,streak]=await Promise.all([load('fire/meteor-rock.webp'),
    ...['flash','orb','ring','streak'].map(key=>load('lightning/lightning-'+key+'.jpg'))])
  const clouds=cloudPlates()
  const style=mobileAppearance()
  const art={silence:orb,fireball:fire,spark:flash,chain:orb,meteor:rock,bolt:streak,judgment:ring,tempest:flash}
  const illustrations=stormCards(clouds,streak,orb,ring,flash)
  const patterns=new Map<string,HTMLCanvasElement>()
  let seal:HTMLCanvasElement|undefined
  const cards=catalog().map((card,i)=>{
    const sample=card.kind==='spell'?card:undefined
    const id=card.art
    const image=sample?art[sample.spell]:pictures.get(id)!
    const face:Face={title:card.name,description:card.kind==='creature'&&card.abilities?abilities(card.abilities,card.tribe):card.description,
      legend:card.kind==='creature'&&card.legend||i===3||i===7||id==='meteor',kind:card.kind,color:id==='silence'?colors.Фиолетовый:Object.values(colors)[i%3],
      cost:card.cost,attack:card.kind==='creature'?card.attack:0,health:card.kind==='creature'?card.health:0}
    if(sample&&!patterns.has(face.color))patterns.set(face.color,ornament(textures.spell,face.color))
    const pattern=sample?patterns.get(face.color):undefined
    function render(mini:boolean,bonus=0,cost=face.cost){
      const illustration=id==='silence'?(seal??=silenceArt(style.unit,orb,ring)):
        id==='bolt'||id==='judgment'||id==='tempest'?illustrations[id]!:image
      const ctx=cardSurface(mini)
      const printed=sample?{...face,cost,discounted:cost<face.cost,
        description:bonus?spellText(sample.spell,bonus):face.description}:face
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
      if(sample&&(printedBonus!==bonus||cost!==fullCost)){release();printedBonus=bonus;fullCost=cost}
      return full??=render(false,bonus,cost)
    }
    function release(){full?.remove();full=undefined}
    return {instance,pricedMini:mini,get mini(){return mini()},preview,release,legend:face.legend,
      source:{get mini(){return mini()},get full(){return preview()},get gold(){return preview()},color:face.color,image}}
  })
  function unitCard(arena:Arena,id:number,description:string){
    const original=arena.card(id)
    const sample=cards.find(c=>c.instance.card===original)
    const art=unitArt(arena,id)
    const position=arena.friendly(id)?id:id-arena.count
    const ctx=cardSurface(false)
    drawCard(ctx,{kind:'creature',title:original?.name??faces[art as keyof typeof faces],
      color:sample?.source.color??Object.values(colors)[position%3],legend:sample?.legend??position===1,
      description:[original?.description,description].filter(Boolean).join(' '),
      cost:original?.cost??'—',attack:arena.power(id),health:arena.shown[id]},pictures.get(art)!,textures,undefined)
    return ctx.canvas
  }
  function portraits(){
    const heroes=new Map<number,{hp:number,baseHP:number,armor:number,freeze:boolean,canvas:HTMLCanvasElement}>()
    function hero(side:number,hp:number,baseHP:number,armor:number,freeze=false){
      const old=heroes.get(side)
      if(old?.hp===hp&&old.baseHP===baseHP&&old.armor===armor&&old.freeze===freeze)return old.canvas
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=520
      const pen=canvas.getContext('2d')!
      pen.translate(260,260);pen.scale(1.35,1.35)
      const look={...style.hero,freeze,ally:!side,hp,baseHP,armor,attack:side?0:3,secrets:side?1:0,quest:false,mini:0,bleed:false}
      const overlay=freeze?(canvas.cloneNode() as HTMLCanvasElement).getContext('2d')!:undefined
      overlay?.setTransform(pen.getTransform())
      drawHero(pen,pictures.get(side?'irga':'serafina')!,look,overlay)
      if(overlay){
        stateLayer(look,{},0)?.(pen,0,-8,frameRadius,0)
        pen.resetTransform()
        pen.drawImage(overlay.canvas,0,0)
      }
      heroes.set(side,{hp,baseHP,armor,freeze,canvas})
      return canvas
    }
    const cache=layerCache()
    const look=style.unit
    const venom=poisonLayer(cache,look,.85)
    const rendered=new Map<number,{key:string,paint:ReturnType<typeof surface>,effects:CreatureState,demos:Demos,wind:ReturnType<typeof windChange>}>()
    function unit(arena:Arena,id:number,state:Turn['state'],effects:CreatureState,now:number,poisoned:boolean,scale:number,left?:number,preview?:Creature){
      const boost=Math.min(1.3,smallBoost(scale))
      const card=preview??arena.card(id)
      const enemy=!preview&&!arena.friendly(id)
      const i=enemy?id-arena.count:id
      const face=preview?.art??unitArt(arena,id)
      const hp=preview?.health??arena.shown[id],baseHP=preview?.health??arena.baseHP[id],attack=preview?.attack??arena.power(id)
      const legend=card?cards.find(c=>c.instance.card===card)?.legend??false:i===1
      const {lifesteal=false,silenced=false,suppressed=false,rattle=0,rebirth=false,armor=0,poison=false,taunt=false,cloak=false,freeze=false,divine=false,barrier=false}=effects
      const enhanced=!preview&&attack>arena.basePower(id)
      const key=[face,hp,attack,enhanced,baseHP,state,legend,lifesteal,taunt,cloak,freeze,divine,barrier,armor,poison,poisoned,rattle,rebirth,boost,silenced,suppressed,left,scale<.3].join('/')
      const old=rendered.get(id)
      if(old?.key===key)return old.paint
      const demos:Demos={...old?.demos}
      if(!freeze)delete demos.freeze
      else if(old&&!old.effects.freeze)demos.freeze={start:now,action:'apply'}
      for(const effect of ['divine','barrier'] as const){
        if(effects[effect])delete demos[effect]
        else if(old?.effects[effect])demos[effect]={start:now,action:'remove'}
      }
      const appearance={...look,face,enhanced,lifesteal,lifestealSize:look.lifestealSize*boost,poisonSize:look.poisonSize*boost,rattleSize:look.rattleSize*boost,rebirthSize:look.rebirthSize*boost,
        side:enemy?'enemy':'ally',hp,baseHP,attack,armor,legend,state,silence:silenced?style.silence:'off',
        taunt:taunt?'active':suppressed?'suppressed':'none',cloak,freeze,divine,barrier,poison,rattle:!!rattle,rebirth} as const
      const tint=poisoned&&look.poisonEffect==='A'?poisonFill(appearance,look):undefined
      // The top of the animated ready chevron reaches y=106 before the offset.
      const marks=state==='ready'&&(poison||rattle||rebirth||lifesteal)?places(appearance):[]
      const readyY=marks.reduce((y,p)=>Math.max(y,p.y+p.r+3-106),look.readyY)
      const wind=windChange(left,now,old?.wind)
      const orbit=wind&&windLayer(cache,{...appearance,...windPreset(legend),windfury:true},.85,scale,wind)
      const paint=surface(cache,pictures.get(face)!,{...appearance,readyY},.85,demos,now,tint,orbit)
      rendered.set(id,{key,paint,effects,demos,wind})
      return paint
    }
    const immunity=stateLayer({...style.hero,barrier:true}, {},0)
    return {hero,unit,venom,immunity}
  }
  return {cards,portraits,unitCard,style,flames,fire,burst,trail,rock,orb,flash,ring,clouds,streak,faces:new Map(cards.map(c=>[c.instance.card,c.source]))}
}
export type Art=Awaited<ReturnType<typeof assets>>
