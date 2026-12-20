import {traitProfile} from '../workshop/appearance.ts'
import {visibleQuests,type Objective} from '../domain/quests.ts'
import {heroLayers} from './heroLayers.ts'
import {portrait} from './portraits.ts'
import {artLoader} from './artLoader.ts'
import {duelArt} from './duelArt.ts'
import {instanceSurfaces} from './instanceSurfaces.ts'
import {heroFrame,type DeckLook} from '../shared/deckLook.ts'
import {heroFace,crops} from '../shared/heroFace.ts'
import type {Player} from '../domain/duel.ts'
import {windLayer} from '../scene/creature/wind.ts'
import {windChange} from './wind.ts'
import {poisonFill,poisonLayer} from '../scene/creature/poison.ts'
import {veilPhase,type Previews as Demos} from '../scene/creature/veil.ts'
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
import type {HeroSample} from '../animation/heroChanges.ts'
import {heroTransition} from './heroTransition.ts'
import {drawHero} from '../heroes/render.ts'
import {surface} from '../scene/creature/render.ts'
import {layerCache} from '../scene/creature/cache.ts'

import {cardArt,load,cardColor,goldFrame} from '../workshop/cardArt.ts'

export async function assets(deck:Card[],library:readonly Card[]=[]){
  const keys=['serafina','irga',...Object.keys(crops)]
  const [resources,loaded]=await Promise.all([cardArt(true),Promise.all(keys.map(portrait))])
  const {flames,surfaceFor,thumbnail,pictures,textures,style,fire,burst,trail,rock,orb,flash,ring,clouds,streak}=resources
  const heroImages=new Map(keys.map((key,i)=>[key,loaded[i]]))
  const loadArt=artLoader(resources,load)
  async function prepare(cards:readonly Card[],pool:readonly Card[],progress?:(done:number,total:number)=>void){
    await loadArt(duelArt(cards,pool),progress)
  }
  await prepare([...deck,...library],library)
  const cards=deck.slice(0,10).map(surfaceFor)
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
    drawCard(ctx,{kind:'creature',faction:original?.faction,tribe:original?.tribe,badges:{style:style.unit,effects},crop:original?.profile?.crop,rarity:original?.rarity,title:original?.name??faces[art as keyof typeof faces],
      color:sample?.source.color??(original?cardColor(original):Object.values(colors)[position%3]),
      legend:sample?.legend??(original?goldFrame(original):position===1),
      description:[effects.burn&&('Горение '+effects.burn+'. В начале хода владельца наносит урон по числу уровней, затем теряет один уровень.'),original?.description,description].filter(Boolean).join(' '),
      cost:original?.cost??'—',attack:arena.power(id),health:arena.shown[id]},pictures.get(art)!,textures,undefined)
    return ctx.canvas
  }
  const portraitFor=heroLayers((side,{face,frame,hp,baseHP,armor,freeze,attack,secrets,burning,changing,quests})=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=520
    const pen=canvas.getContext('2d')!
    pen.translate(260,260);pen.scale(1.35,1.35)
    const goals=visibleQuests(quests??[],secrets)
    const look={...style.hero,...heroFrame(frame??'profile'),freeze,ally:!side,hp,baseHP,armor,attack,secrets,...goals,bleed:false}
    const overlay=freeze||burning||changing?(canvas.cloneNode() as HTMLCanvasElement).getContext('2d')!:undefined
    overlay?.setTransform(pen.getTransform())
    drawHero(pen,heroImages.get(face)!,look,overlay,undefined,false,true,goals.miniProgress)
    if(changing&&overlay)return {canvas,front:burning?overlay.canvas:undefined,
      animate:heroTransition(pen,overlay.canvas,heroImages.get(face)!,look)}
    if(overlay){
      if(freeze)stateLayer(look,{},0)?.(pen,0,-8,frameRadius,0)
      pen.resetTransform()
      pen.drawImage(overlay.canvas,0,0)
    }
    return {canvas,front:burning?overlay?.canvas:undefined}
  })
  function portraits(looks:readonly DeckLook[]=[],activeTop=false){
    const practice={}
    const fronts:(HTMLCanvasElement|undefined)[]=[]
    function hero(side:number,hp:number,baseHP:number,armor:number,freeze=false,player?:Player,attack=0,secrets=0,burning=false,change?:HeroSample,settings=style.hero,quests?:readonly Objective[]){
      const face=change?.face??heroFace(player,side),frame=player?looks[player.seat]?.frame:undefined
      const layer=portraitFor(player??practice,side,{face,quests,changing:!!change?.frame,frame,hp,baseHP,armor,freeze,attack,secrets,burning})
      fronts[side]=layer.front
      return change?.frame&&layer.animate?layer.animate(change.frame,settings):layer.canvas
    }
    const cache=layerCache()
    const look=style.unit
    const normal=traitProfile(style,false),gold=traitProfile(style,true)
    const venom=poisonLayer(cache,look,.85)
    const rendered=new Map<number,{key:string,paint:ReturnType<typeof surface>,effects:CreatureState,demos:Demos,wind:ReturnType<typeof windChange>}>()
    function unit(arena:Arena,id:number,state:Turn['state'],effects:CreatureState,now:number,poisoned:boolean,scale:number,left?:number,preview?:Creature,before?:{hp:number,armor:number}){
      const boost=Math.min(1.3,smallBoost(scale))
      const card=preview??arena.card(id)
      const enemy=!preview&&!arena.friendly(id)
      const i=enemy?id-arena.count:id
      const face=preview?.art??unitArt(arena,id)
      const hp=preview?.health??before?.hp??arena.shown[id],baseHP=preview?.health??arena.baseHP[id],attack=preview?.attack??arena.power(id)
      const legend=card?artwork.get(card)?.legend??goldFrame(card):i===1
      const {lifesteal=false,silenced=false,suppressed=false,rattle=0,rebirth=false,poison=false,taunt=false,cloak=false,freeze=false,divine=false,barrier=false}=effects
      const armor=before?.armor??effects.armor??0
      const enhanced=!preview&&attack>arena.basePower(id)
      const key=[card?.cardId,face,hp,attack,enhanced,baseHP,state,legend,lifesteal,taunt,cloak,freeze,divine,barrier,armor,poison,poisoned,rattle,rebirth,boost,silenced,suppressed,left,scale<.3].join('/')
      const old=rendered.get(id)
      if(old?.key===key)return old.paint
      const profile=legend?gold:normal
      const demos:Demos={...old?.demos}
      if(old&&!!old.effects.cloak!==cloak){
        const from=veilPhase({cloak:!cloak,cloakSpeed:profile.cloakSpeed},old.demos.cloak,now).level
        demos.cloak={start:now,action:cloak?'apply':'remove',from}
      }
      if(!freeze)delete demos.freeze
      else if(old&&!old.effects.freeze)demos.freeze={start:now,action:'apply'}
      for(const effect of ['divine','barrier'] as const){
        if(effects[effect])delete demos[effect]
        else if(old?.effects[effect])demos[effect]={start:now,action:'remove'}
      }
      const appearance={...profile,...card?.profile?.portrait,face,enhanced,lifesteal,lifestealSize:look.lifestealSize*boost,poisonSize:look.poisonSize*boost,rattleSize:profile.rattleSize*boost,rebirthSize:look.rebirthSize*boost,
        side:enemy!==activeTop?'enemy':'ally',hp,baseHP,attack,armor,legend,state,silence:silenced?style.silence:'off',
        taunt:taunt?'active':suppressed?'suppressed':'none',cloak,freeze,divine,barrier,poison,rattle:!!rattle,rebirth} as const
      const tint=poisoned&&look.poisonEffect==='A'?poisonFill(appearance,look):undefined
      // The top of the animated ready chevron reaches y=106 before the offset.
      const marks=state==='ready'&&(poison||rattle||rebirth||lifesteal)?places(appearance):[]
      const readyY=marks.reduce((y,p)=>Math.max(y,p.y+p.r+3-106),look.readyY)
      const wind=windChange(left,now,old?.wind)
      const orbit=wind&&windLayer(cache,{...appearance,windfury:true},.85,scale,wind)
      const paint=surface(cache,pictures.get(face)!,{...appearance,readyY},.85,demos,now,tint,orbit)
      rendered.set(id,{key,paint,effects,demos,wind})
      return paint
    }
    const immunity=stateLayer({...style.hero,barrier:true}, {},0)
    return {hero,unit,venom,immunity,front:(side:number)=>fronts[side]}
  }
  return {prepare,thumbnail,heroImages,cards,handSurface,choiceSurface:surfaceFor,portraits,unitCard,style,flames,fire,burst,trail,rock,orb,flash,ring,clouds,streak,faces:facesByCard,artwork}
}
export type Art=Awaited<ReturnType<typeof assets>>
