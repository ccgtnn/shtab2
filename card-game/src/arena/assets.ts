import {heroScale,portraitHalf,portraitZoom,type SecretTarget} from './secretTarget.ts'
import {loadGuardFrames} from '../scene/creature/guardFrame.ts'
import type {Contact} from '../animation/shieldImpact.ts'
import coinUrl from './coin.svg?inline'
import {coin} from '../release/coin.ts'
import {rewards,inserts} from '../release/bonuses.ts'
import {templates} from '../domain/effects/creation.ts'
import {instanceSurfaces} from './instanceSurfaces.ts'
import {heroFrame,type DeckLook} from '../shared/deckLook.ts'
import {heroFace,crops,cropFace} from '../shared/heroFace.ts'
import type {Player} from '../domain/duel.ts'
import {windLayer} from '../scene/creature/wind.ts'
import {windPreset} from '../scene/creature/windPreset.ts'
import {windChange} from './wind.ts'
import {flameArt} from '../scene/creature/rebirth.ts'
import {poisonFill,poisonLayer} from '../scene/creature/poison.ts'
import type {Demos} from '../scene/states/model.ts'
import type {CreatureState} from '../domain/creatureStates.ts'
import {unitArt} from './strike.ts'
import type {Arena} from '../animation/arena.ts'
import type {Turn} from '../scene/creature/turn.ts'
import type {Card,Creature} from '../domain/cards.ts'
import {cardSurface,drawCard,colors} from '../workshop/render.ts'
import {places} from '../scene/creature/marks.ts'
import {smallBoost} from '../scene/creature/flow.ts'
import {faces} from '../creatures/settings.ts'
import {frameRadius} from '../heroes/markers.ts'
import {stateLayer} from '../scene/states/index.ts'
import {armorGain} from '../scene/armorGain.ts'
import {drawHero,styles} from '../heroes/render.ts'
import {surface} from '../scene/creature/render.ts'
import {layerCache} from '../scene/creature/cache.ts'

import {cardArt,load,cardColor} from '../workshop/cardArt.ts'

export async function assets(deck:Card[],library:readonly Card[]=[]){
  const [relics,sand,powerAtlas,{surfaceFor,thumbnail,pictures,textures,style,fire,burst,trail,rock,orb,flash,ring,clouds,streak}]=await Promise.all([
    load('mirage/relics.webp'),load('mirage/sand.webp'),load('hero-powers.webp'),cardArt(),loadGuardFrames()
  ])
  await Promise.all(['serafina','irga'].map(async name=>pictures.set(name,await load(name+'.webp'))))
  const coinImage=new Image()
  coinImage.src=coinUrl
  pictures.set(coin.art,coinImage)
  const heroImages=new Map<string,HTMLImageElement|HTMLCanvasElement>(pictures)
  await Promise.all(Object.keys(crops).map(async key=>{
    const image=thumbnail(key)
    await image.decode()
    heroImages.set(key,cropFace(image,key))
  }))
  const flames=flameArt(new Map([['fire-trail',trail],['fire-burst',burst]]))
  const required=new Set<string>(['vb2-sun-23','vb2-mirage-23',coin.art])
  for(const card of [...deck,...library]){
    required.add(card.art)
    for(const effect of card.recipe?.effects??[])for(const step of effect.steps){
      if('reward' in step)required.add(rewards[step.reward].art)
      if('insert' in step)required.add(inserts[step.insert].art)
      if('template' in step)required.add(templates[step.template].art)
      if('action' in step&&step.action==='create'&&'token' in step)required.add(step.token.art)
    }
    const r=card.kind==='creature'&&card.abilities?.rattle
    if(r&&typeof r==='object'&&r.kind==='summon')required.add(r.card.art)
  }
  await Promise.all([...required].map(id=>thumbnail(id).decode()))
  const cards=deck.map(surfaceFor)
  const artwork=new WeakMap(cards.map(c=>[c.instance.card,c]))
  const facesByCard=new WeakMap(cards.map(c=>[c.instance.card,c.source]))
  const handSurface=instanceSurfaces(card=>{
    const surface=surfaceFor(card)
    // Summon effects and board portraits only need the shared card artwork.
    if(!artwork.has(card)){
      artwork.set(card,surface)
      facesByCard.set(card,surface.source)
    }
    return surface
  })
  function unitCard(arena:Arena,id:number,effects:CreatureState,description:string){
    const original=arena.card(id)
    const sample=original?artwork.get(original):undefined
    const art=unitArt(arena,id)
    const position=arena.friendly(id)?id:id-arena.count
    const ctx=cardSurface(false)
    drawCard(ctx,{kind:'creature',tribe:original?.tribe,badges:{style:style.unit,effects},crop:original?.profile?.crop,rarity:original?.rarity,title:original?.name??faces[art as keyof typeof faces],
      color:sample?.source.color??(original?cardColor(original):Object.values(colors)[position%3]),
      legend:sample?.legend??original?.profile?.gold??position===1,
      description:[original?.description,description].filter(Boolean).join(' '),
      cost:original?.cost??'—',attack:arena.power(id),health:arena.shown[id]},pictures.get(art)!,textures,undefined)
    return ctx.canvas
  }
  function portraits(looks:readonly DeckLook[]=[],activeTop=false,ice?:(id:number,frozen:boolean,now:number)=>Demos['freeze']){
    const bottom:SecretTarget={x:0,y:0,r:0,slots:[]}
    const heroes=new Map<number,{frame?:DeckLook['frame'],face:string,secretColors:readonly string[],progress:number,required:number,hp:number,baseHP:number,armor:number,movingArmor:boolean,attack:number,freeze:boolean,canvas:HTMLCanvasElement,slots:SecretTarget['slots']}>()
    function hero(side:number,hp:number,baseHP:number,armor:number,freeze=false,player?:Player,attack=0,secretColors:readonly string[]=[],progress=0,required=0,movingArmor=false){
      const old=heroes.get(side),face=heroFace(player,side)
      const frame=player?looks[player.seat]?.frame:undefined
      if(old?.hp===hp&&old.frame===frame&&old.baseHP===baseHP&&old.armor===armor&&old.movingArmor===movingArmor&&old.freeze===freeze&&old.attack===attack&&old.face===face&&old.secretColors.length===secretColors.length&&secretColors.every((color,i)=>color===old.secretColors[i])&&old.progress===progress&&old.required===required)return old
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=portraitHalf*2
      const pen=canvas.getContext('2d')!
      pen.translate(portraitHalf,portraitHalf);pen.scale(portraitZoom,portraitZoom)
      const look={...style.hero,...heroFrame(frame??'profile'),movingArmor,freeze,ally:!side,hp,baseHP,armor,attack,secrets:secretColors.length,secretColors,quest:required>0,progress,required:required||1,questCounter:true,questSize:146,mini:0,bleed:false}
      const overlay=freeze?(canvas.cloneNode() as HTMLCanvasElement).getContext('2d')!:undefined
      overlay?.setTransform(pen.getTransform())
      const slots=drawHero(pen,heroImages.get(face)!,look,overlay)
      if(overlay){
        stateLayer(look,{},0)?.(pen,0,-8,frameRadius,0)
        pen.resetTransform()
        pen.drawImage(overlay.canvas,0,0)
      }
      const entry={slots,movingArmor,frame,face,secretColors,hp,baseHP,armor,attack,freeze,progress,required,canvas}
      heroes.set(side,entry)
      return entry
    }
    const cache=layerCache()
    const look=style.unit
    const venom=poisonLayer(cache,look,.85)
    const rendered=new Map<number,{key:string,paint:ReturnType<typeof surface>,effects:CreatureState,demos:Demos,wind:ReturnType<typeof windChange>}>()
    function unit(arena:Arena,id:number,state:Turn['state'],effects:CreatureState,now:number,poisoned:boolean,scale:number,left?:number,preview?:Creature,contact?:Contact){
      const boost=Math.min(1.3,smallBoost(scale))
      const card=preview??arena.card(id)
      const enemy=!preview&&!arena.friendly(id)
      const i=enemy?id-arena.count:id
      const face=preview?.art??unitArt(arena,id)
      const hp=preview?.health??arena.shown[id],baseHP=preview?.health??arena.baseHP[id],attack=preview?.attack??arena.power(id)
      const legend=card?artwork.get(card)?.legend??!!(card.rarity==='legendary'||card.legend||card.profile?.gold):i===1
      const {lifesteal=false,silenced=false,suppressed=false,rattle=0,rebirth=false,armor=0,poison=false,taunt=false,cloak=false,freeze=false,divine=false,barrier=false}=effects
      const enhanced=!preview&&attack>arena.basePower(id)
      const key=[card?.cardId,face,hp,attack,enhanced,baseHP,state,legend,lifesteal,taunt,cloak,freeze,divine,barrier,armor,poison,poisoned,rattle,rebirth,boost,silenced,suppressed,left,scale<.3].join('/')
      const old=rendered.get(id)
      if(old?.key===key)return old.paint
      const demos:Demos={...old?.demos}
      demos.freeze=ice?.(id,freeze,now)
      for(const effect of ['divine','barrier'] as const){
        if(effects[effect])delete demos[effect]
        else if(effect==='divine'&&contact&&old?.effects.divine)
          demos.divine={start:now-contact.age/1000,action:'remove',angle:contact.angle}
        else if(old?.effects[effect])demos[effect]={start:now,action:'remove'}
      }
      const appearance={...look,...card?.profile?.portrait,face,enhanced,lifesteal,lifestealSize:look.lifestealSize*boost,poisonSize:look.poisonSize*boost,rattleSize:look.rattleSize*boost,rebirthSize:look.rebirthSize*boost,
        side:enemy!==activeTop?'enemy':'ally',hp,baseHP,attack,armor,legend,state,silence:silenced?style.silence:'off',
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
    function shield(c:CanvasRenderingContext2D,side:number,x:number,y:number,r:number,gain:{amount:number,age:number}){
      const entry=heroes.get(side)
      if(!entry?.armor)return
      const variant=heroFrame(entry.frame??'profile').variant??style.hero.variant
      const scale=heroScale(r)
      c.save()
      c.translate(x,y)
      c.scale(scale,scale)
      armorGain(c,{...style.hero,armor:entry.armor},variant==='A'?.085:styles[variant].edge,gain)
      c.restore()
    }
    return {bottom,hero,unit,venom,immunity,shield}
  }
  return {relics,sand,powerAtlas,thumbnail,heroImages,cards,handSurface,choiceSurface:surfaceFor,portraits,unitCard,style,flames,fire,burst,trail,rock,orb,flash,ring,clouds,streak,faces:facesByCard,artwork}
}
export type Art=Awaited<ReturnType<typeof assets>>
