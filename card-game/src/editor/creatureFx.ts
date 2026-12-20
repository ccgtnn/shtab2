import {reactionFields,hitStyles} from '../domain/creatureFx.ts'
import {placementFields,placementStyles,hues} from '../domain/traitFx.ts'
import type {Defaults} from '../domain/fxSettings.ts'
import type {Creature} from '../domain/cards.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {placementFor} from '../workshop/appearance.ts'
import {cueProgress} from '../animation/abilityCue.ts'
import {impactFrame} from '../animation/creatureImpact.ts'
import {placementPaint,placementRoom} from '../scene/creature/placement.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {unitLayer} from './cropping.ts'

type Event='placement'|'reactionFx'
type Prefs={raw:Defaults,defaults:Defaults,shared:boolean,change:(patch:Defaults)=>void}

export function creatureControls(root:HTMLElement,art:CardArt,card:Creature,event:Event,prefs:Prefs){
  const place=event==='placement'
  const raw={...prefs.raw[event]}
  const look={...placementFor(art.style,card),...card.profile?.reactionFx}
  const inherited={...placementFor(art.style,{...card,profile:undefined}),...(!prefs.shared&&prefs.defaults[event])}
  function change(key:string,value?:number|string|boolean){
    const patch:Record<string,unknown>={...raw}
    if(value===undefined)delete patch[key]
    else patch[key]=value
    if(!place&&key!=='enabled'&&value!==undefined)patch.enabled=true
    prefs.change({[event]:Object.keys(patch).length?patch:undefined})
  }
  function select(key:string,title:string,options:Record<string,string>,fallback:string){
    const label=document.createElement('label'),field=document.createElement('select')
    field.id=key
    if(key!=='enabled')field.add(new Option((prefs.shared?'Мастерская':'Общее')+' · '+options[fallback],''))
    for(const [value,name] of Object.entries(options))field.add(new Option(name,value))
    field.value=key==='enabled'?String(!!card.profile?.reactionFx&&look.enabled!==false):String(Reflect.get(raw,key)??'')
    field.onchange=()=>change(key,!field.value?undefined:key==='enabled'?field.value==='true':field.value)
    label.append(title,field);root.append(label)
  }
  root.hidden=false
  if(place){
    select('placementStyle','Эффект',placementStyles,inherited.placementStyle)
    select('placementColor','Цвет',hues,inherited.placementColor)
  }else{
    select('enabled','Реакция',{true:'Вкл.',false:'Выкл.'},'false')
    select('hitStyle','Удар',hitStyles,inherited.hitStyle)
  }
  for(const [key,name,min,max] of place?placementFields:reactionFields){
    const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('span')
    input.id=key;input.type='range';input.min=String(min);input.max=String(max)
    input.value=String(look[key])
    const show=()=>out.textContent=input.value+'%'
    show()
    input.oninput=show
    input.onchange=()=>change(key,input.valueAsNumber)
    label.append(name,input,out);root.append(label)
  }
}

export function creaturePreview(c:CanvasRenderingContext2D,art:CardArt,card:Creature,event:Event){
  const layer=unitLayer(art,card,layerCache(),1)
  const look={...placementFor(art.style,card),...card.profile?.reactionFx}
  const paint=event==='placement'?placementPaint(c,look):undefined
  const scale=paint?Math.min(.7,230/placementRoom(look)):.72
  const armor=card.abilities?.armor??0
  const frame=!paint&&card.profile?.reactionFx&&look.enabled!==false?
    impactFrame({armor:Math.min(1,armor),left:Math.max(0,armor-1),hp:armor?0:1,poison:false},card.health,look):undefined
  return (_before:number,now:number)=>{
    if(now<0)now=paint?38000/look.placementSpeed:220+6000/look.reactionSpeed
    const t=now/1000,progress=cueProgress({start:0,loop:false},t,look.placementSpeed)
    if(frame)frame.age=(now-220)*look.reactionSpeed/100
    const running=paint?progress<1:!!frame&&frame.age<950
    c.save();c.translate(320,240);c.scale(scale,scale)
    paint?.(progress)
    layer(c,t,0,running&&frame&&frame.age>=0?frame:undefined)
    c.restore()
    return running
  }
}
