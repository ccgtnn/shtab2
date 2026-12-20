import {traitProfile} from '../workshop/appearance.ts'
import {windLayer} from '../scene/creature/wind.ts'
import {surface} from '../scene/creature/render.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {centered,zoomAtCenter,fitted,fittedZoom,maxCardZoom,type Crop} from '../domain/crop.ts'
import type {Card,Creature} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'
import type {CardArt} from '../workshop/cardArt.ts'

export function unitLayer(art:CardArt,card:Creature,cache:ReturnType<typeof layerCache>,density:number,
  values:Crop={...centered,...card.profile?.portrait}){
  const image=art.thumbnail(card.art)
  const legend=!!(card.legend||card.profile?.gold||card.rarity==='legendary')
  const look={...traitProfile(art.style,legend),...values,face:card.art,
    windfury:!!card.abilities?.windfury,windLeft:'2',
    side:'ally',state:'normal',hp:card.health,baseHP:card.health,attack:card.attack,
    taunt:card.abilities?.taunt?'active':'none',cloak:!!card.abilities?.cloak,divine:!!card.abilities?.divine,freeze:false,
    poison:!!card.abilities?.poison,rebirth:!!card.abilities?.rebirth,lifesteal:!!card.abilities?.lifesteal,
    rattle:!!card.abilities?.rattle,armor:card.abilities?.armor??0,barrier:!!card.abilities?.barrier} as const
  return surface(cache,image,look,density,{},0,undefined,windLayer(cache,look,density,1))
}

export function cropping(art:CardArt,el:(id:string)=>HTMLElement,commit:(patch:Edit)=>void){
  const target=el('artboard'),cache=layerCache()
  const fields=['zoom','panX','panY'] as const
  const range=(key:typeof fields[number])=>el(key) as HTMLInputElement
  let card:Card,mode:'crop'|'portrait'='crop',revision=0,frame=0
  let anchor:Crop|undefined
  let values:Crop={...centered}
  function paint(){
    const image=art.thumbnail(card.art)
    if(!image.complete||!image.naturalWidth){
      const pending=++revision
      image.decode().then(()=>{if(revision===pending)paint()}).catch(()=>{
        if(revision===pending)target.textContent='Не удалось загрузить арт'
      })
      return
    }
    if(mode==='portrait'&&card.kind==='creature'){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=680
      const c=canvas.getContext('2d')!
      c.translate(340,340);c.scale(1.8,1.8)
      unitLayer(art,card,cache,1.8,values)(c,0)
      cache.prune()
      target.replaceChildren(canvas)
    }else{
      if(!values.fit){
        const zoom=fittedZoom(image.naturalWidth,image.naturalHeight,values)
        range('zoom').value=String(zoom)
        el('zoomValue').textContent=zoom+'%'
      }
      const profile={color:card.profile?.color??'Бирюзовый',...card.profile,crop:values}
      target.replaceChildren(art.surfaceFor({...card,profile}).preview())
    }
  }
  function refresh(){
    for(const k of fields){
      range(k).value=String(values[k])
      el(k+'Value').textContent=values[k]+(k==='zoom'?'%':'')
    }
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})
  }
  function show(next:Card){
    revision++
    anchor=undefined
    card=next
    if(card.kind!=='creature')mode='crop'
    el('fieldMode').hidden=card.kind!=='creature'
    el('fieldMode').setAttribute('aria-pressed',String(mode==='portrait'))
    el('cardMode').setAttribute('aria-pressed',String(mode==='crop'))
    range('zoom').max=mode==='crop'?String(maxCardZoom):'220'
    range('zoom').title=mode==='crop'?'100% — иллюстрация целиком':'Масштаб портрета'
    const {zoom,panX,panY}=art.style.unit
    values=mode==='crop'?{...(card.profile?.crop??fitted)}:{zoom,panX,panY,...card.profile?.portrait}
    refresh()
  }
  el('cardMode').onclick=()=>{mode='crop';show(card)}
  el('fieldMode').onclick=()=>{mode='portrait';show(card)}
  el('resetCrop').onclick=()=>commit({[mode]:undefined})
  const save=()=>commit({[mode]:{...values}})
  for(const k of fields){
    range(k).oninput=()=>{
      const image=art.thumbnail(card.art)
      if(k==='zoom'&&mode==='crop'&&image.naturalWidth){
        anchor??={...values}
        values=zoomAtCenter(image.naturalWidth,image.naturalHeight,anchor,range(k).valueAsNumber)
      }else values[k]=range(k).valueAsNumber
      refresh()
    }
    range(k).onchange=save
  }
  let drag:{x:number,y:number,start:Crop}|undefined
  target.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    target.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,start:{...values}}
  }
  target.onpointermove=e=>{
    if(!drag||!target.hasPointerCapture(e.pointerId))return
    const limit=(n:number)=>Math.round(Math.max(-100,Math.min(100,n)))
    values.panX=limit(drag.start.panX+(e.clientX-drag.x)*300/target.clientWidth)
    values.panY=limit(drag.start.panY+(e.clientY-drag.y)*300/target.clientHeight)
    refresh()
  }
  target.onpointerup=e=>{
    if(drag&&e.isPrimary){
      const {start}=drag
      drag=undefined
      if(start.panX!==values.panX||start.panY!==values.panY)save()
    }
  }
  target.onpointercancel=()=>{drag=undefined;show(card)}
  return show
}
