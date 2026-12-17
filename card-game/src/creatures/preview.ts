import {lifePreview} from './lifeDemo.ts'
import type {Styles} from './rarityEffects.ts'
import {windLayer} from '../scene/creature/wind.ts'
import {poisonPairs} from './poisonDemo.ts'
import {poisonLayer,poisonFill} from '../scene/creature/poison.ts'
import {cueProgress} from '../animation/abilityCue.ts'
import {placementPaint,placementRoom} from '../scene/creature/placement.ts'
import {closeGap,fitRow} from './formation.ts'
import type {Frame} from '../animation/reaction.ts'
import type {AbilityCue} from './abilityPanel.ts'
import {flameArt,returnPortrait} from '../scene/creature/rebirth.ts'
import {demise} from '../scene/creature/death.ts'
import {combatPlan,deathProgress,returnProgress} from './combat.ts'
import type {Run} from './combatPanel.ts'
import {auraPaint,auraVisible,auraBounds} from '../scene/creature/aura.ts'
import {isMark} from '../scene/creature/marks.ts'
import {smallBoost} from '../scene/creature/flow.ts'
import type {PreviewState as State,Previews as Demos} from '../scene/creature/veil.ts'
import {frameClock} from '../heroes/timeline.ts'
import {positions} from '../scene/layout.ts'
import {extent} from '../scene/creature/geometry.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {surface} from '../scene/creature/render.ts'
import {animates} from '../scene/creature/legend.ts'
import {comparison,type Mode,type CategoryId} from './comparisons.ts'
import type {Settings} from './settings.ts'
import {field,type Overrides} from './field.ts'

type Item={x:number,y:number,scale:number,s:Settings,id?:number,r?:number,cell?:[number,number,number,number],label?:string,bottom?:number,labelWidth?:number}
export function preview(canvas:HTMLCanvasElement,images:Map<string,HTMLImageElement>){
  const clock=frameClock()
  const flames=flameArt(images)
  const cache=layerCache()
  let painting=false
  let paintFrame:(phase:number)=>boolean
  function tick(phase:number){
    painting=paintFrame(phase)
    return painting
  }
  const c=canvas.getContext('2d')!
  let options:Item[]=[]
  function optionAt(x:number,y:number){
    return options.find(v=>v.cell&&x>=v.cell[0]&&x<v.cell[2]&&y>=v.cell[1]&&y<v.cell[3])
  }
  let slots:Item[]=[]
  let absent:number|undefined
  function pick(x:number,y:number){
    return slots.find(p=>p.id!==absent&&Math.abs(x-p.x)<=p.r!&&Math.abs(y-p.y)<=p.r!)
  }
  let replay:((key:State)=>void)|undefined
  function render(mode:Mode,category:CategoryId,s:Settings,n:number,edits:Overrides,selected?:number,run?:Run,cue?:AbilityCue,styles?:Styles){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(3,devicePixelRatio)
    if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr)
    if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr)
    c.setTransform(dpr,0,0,dpr,0,0)
    const row=mode==='field'?field(w,innerHeight,n,s,edits,styles):undefined
    if(row){
      const factor=fitRow(row,w,h,innerHeight)
      for(const p of row)p.scale*=factor
    }
    const items:Item[]=row??arrange(mode,category,s,w,h,cue?.kind==='poison')
    const life=cue?.kind==='lifesteal'&&mode==='large'&&s.lifesteal&&s.silence==='off'?
      lifePreview(c,items[0],images.get('serafina')!,cue,w,h):undefined
    const poison=cue?.kind==='poison'?poisonPairs(items,cue,w,h,mode==='game',row,selected,innerHeight):undefined
    const underlays:((time:number)=>void)[]=[]
    absent=undefined
    let revision=0
    slots=mode==='field'?items:[]
    options=mode==='compare'?items:[]
    let demos:Demos={}
    let leader=true
    const draws=items.map((item,index)=>{
      const {x,y,s}=item
      const role=poison?.roles.get(item)
      const victim=role&&!role.source?role.pair:undefined
      const focus=mode!=='field'||item.id===selected
      const ability=focus?cue:undefined
      const demo=ability?.kind==='rebirth'?ability:undefined
      const playback=demo??(focus?run:undefined)
      const plan=playback?combatPlan(demo?{...s,reaction:'lethal'}:s,playback.start,mode==='field'):undefined
      const lethal=plan?.before.reaction==='lethal'
      const move=lethal&&!plan.returns&&row&&item.id!==undefined?closeGap(row,item.id,w,h,innerHeight):undefined
      const animated=animates(s)||(auraVisible(s)&&s.auraSpeed>0)||(s.silence!=='off'&&s.chainSpeed>0)||(s.frame==='D'&&!!s.motion&&!!s.speed)
      let hit:Frame|undefined
      let progress=-1
      const active=auraVisible(s)
      const scaleOf=()=>active&&item.r?Math.min(item.scale,item.r/172):item.scale
      // Keep the aura and the portrait on the same moving anchor.
      const transform=()=>{
        const pose=role?.pair.frame.pose
        if(pose){
          const point=role.source?pose.attacker:pose.target
          c.translate(point.x,point.y)
          c.rotate(point.angle)
          if(role.source)c.scale(pose.attacker.scale,pose.attacker.scale)
        }else c.translate(item.x,item.y)
        const zoom=scaleOf()
        c.scale(zoom,zoom)
      }
      const scale=scaleOf()
      const placement=ability?.kind==='placement'&&s.silence==='off'?ability:undefined
      let showing=false
      if(active||placement){
        const [left,top,right,bottom]=item.cell??[0,0,w,h]
        const room=Math.min(x-left,right-x,y-top,bottom-y-(item.label?22:0))
        const underlay=active?auraPaint(c,s,room/scale):undefined
        const signal=placement?placementPaint(c,s):undefined
        let version=-1,mask:Path2D
        underlays.push(phase=>{
          if(progress>=0)return
          c.save()
          if(!item.cell){
            if(version!==revision){
              mask=fieldMask(items,item,absent,w,h)
              version=revision
            }
            c.clip(mask,'evenodd')
          }
          transform()
          underlay?.(phase,item.id??index)
          if(placement&&signal){
            const t=cueProgress(placement,clock.seconds(),s.placementSpeed)
            signal(t)
            showing=placement.loop||t<1
          }
          c.restore()
        })
      }
      const density=Math.max(.75,Math.min(3,scale*dpr))
      const boost=smallBoost(scale)
      const icon=Math.min(1.3,boost)
      const notify=plan&&leader
      if(notify)leader=false
      const tint=victim?.attacker.poisonEffect==='A'?poisonFill(s,victim.attacker):undefined
      const wind=windLayer(cache,s,density,scale,ability?.kind==='windfury'?ability:undefined)
      const build=(settings:Settings)=>surface(cache,images.get(s.face)!,{...settings,dropSize:s.dropSize*boost,
        poisonSize:s.poisonSize*icon,rattleSize:s.rattleSize*icon,rebirthSize:s.rebirthSize*icon,lifestealSize:s.lifestealSize*icon},density,
        selected===undefined||mode!=='field'||selected===item.id?demos:{},clock.seconds(),tint,wind)
      let paint=build(plan?.before??s)
      const after=victim?build({...s,hp:0}):plan?build(plan.after):undefined
      const death=(victim||lethal)&&after?demise(after,s.deathStyle,s.reactionPower):undefined
      const overlay=victim?poisonLayer(cache,victim.attacker,density):ability?.kind==='rattle'?paint.pulse:undefined
      const revive=plan?.returns?returnPortrait(paint,flames()):undefined
      let rise=0
      const sample=()=>{
        if(victim){
          progress=victim.frame.death
          if(row){
            const hidden=progress>=0?item.id:undefined
            if(hidden!==absent)revision++
            absent=hidden
          }
        }
        hit=plan&&playback?plan.track.sample(clock.seconds(),playback.loop):undefined
        if(hit?.contact&&notify)run?.contact(hit)
        if(death&&hit){
          rise=revive?returnProgress(hit.age):0
          progress=rise===1?-1:deathProgress(hit.age)
          if(move||revive&&row){
            const hidden=progress>=0?item.id:undefined
            if(move?.(hit.age)||hidden!==absent)revision++
            absent=hidden
          }
        }
      }
      const reset=()=>{paint=build(s)}
      const draw=(phase:number)=>{
        const {x,y}=item
        c.save()
        transform()
        const layer=after&&(victim?.frame.lethal||rise<1&&hit&&hit.age>=0)?after:paint
        const slot=item.id??(category==='bleed'||category==='sleep'||category==='targets'?0:index)
        let playing=showing||!!hit?.running||!!role?.pair.frame.running
        if(death&&progress>=0){
          if(revive&&rise>0)revive(c,rise,phase,slot)
          else death(c,progress,phase,slot)
        }else{
          const t=victim?.frame.effect??(ability&&overlay?cueProgress(ability,clock.seconds()):1)
          playing=layer(c,phase,slot,rise===1?undefined:hit,t,overlay)||playing||animated
          if(!victim&&ability&&overlay&&(ability.loop||t<1))playing=true
        }
        c.restore()
        if(item.label){
          c.font='14px Georgia'
          c.textAlign='center'
          c.fillStyle='#ffda97'
          c.fillText(item.label,x,item.bottom!,item.labelWidth)
        }
        if(progress<0&&item.id!==undefined&&item.id===selected){
          c.strokeStyle='#fff1bc'
          c.lineWidth=2
          c.setLineDash([4,3])
          const r=item.r!
          c.beginPath()
          c.roundRect(x-r,y-r,2*r,2*r,10)
          c.stroke()
          c.setLineDash([])
        }
        return playing
      }
      return {draw,reset,sample,attacker:!!role?.source}
    })
    // The moving attacker crosses other slots on staggered fields.
    if(poison)draws.sort((a,b)=>Number(a.attacker)-Number(b.attacker))
    replay=key=>{
      demos={[key]:{action:'play',start:clock.seconds()}}
      for(const item of draws)item.reset()
      cache.prune()
      if(!painting){painting=true;clock([tick],100)}
    }
    cache.prune()
    paintFrame=phase=>{
      c.clearRect(0,0,w,h)
      if(mode==='field'){
        c.fillStyle='#b2dcff40'
        c.fillRect(.08*w,h/2,.84*w,1)
      }
      if(poison)for(const pair of poison.pairs)if(pair.advance(clock.seconds()))revision++
      for(const item of draws)item.sample()
      for(const underlay of underlays)underlay(phase)
      let active=false
      for(const item of draws)if(item.draw(phase))active=true
      return life?.(clock.seconds())||active
    }
    if(!painting){painting=true;clock([tick],100)}
  }
  return {render,pick,optionAt,seconds:clock.seconds,replay:(key:State)=>replay?.(key)}
}

function arrange(mode:Mode,category:CategoryId,s:Settings,w:number,h:number,duel:boolean):Item[]{
  const wide=innerWidth>740&&innerWidth>innerHeight
  const variants=mode==='compare'?comparison(category,s,wide):[{s,label:''}]
  const strip=(isMark(category)||category==='windfury'||category==='poisonFx'||category==='aura')&&variants.length===3&&h<w*.68
  const cols=variants.length===1?1:duel||strip?3:wide?(variants.length===6?3:variants.length):2
  const cw=w/cols,ch=h/Math.ceil(variants.length/cols)
  const room=Math.max(1,Math.min(cw,ch-(variants.length>1?24:0)))
  const clearance=(category==='rebirth'&&s.rebirth||category==='combat'&&s.reaction==='lethal')&&mode!=='game'?310:0
  const signalRoom=category==='placement'&&mode!=='game'?placementRoom(s):0
  const limit=Math.max(clearance,signalRoom,variants.some(v=>auraVisible(v.s)&&v.s.auraStyle==='A')?263:0,...variants.map(v=>Math.max(180,extent(v.s)+6,auraVisible(v.s)?auraBounds(v.s).y+26:0)))
  const r=positions(innerWidth,innerHeight,1,0)[0].r
  const scale=Math.min(room/(2*limit),(mode==='game'?r/160:room/(mode==='compare'&&category==='turn'?365:450))*s.size/100)
  return variants.map((v,i)=>{
    const row=Math.floor(i/cols)
    const count=Math.min(cols,variants.length-row*cols)
    const x=w/2+(i%cols-(count-1)/2)*cw
    return {...v,scale,x,y:(row+.5)*ch-(v.label?10:0),bottom:(row+1)*ch-7,labelWidth:cw-6,
      cell:[x-cw/2,row*ch,x+cw/2,(row+1)*ch]}
  })
}

function fieldMask(items:Item[],self:Item,absent:number|undefined,w:number,h:number){
  const mask=new Path2D()
  mask.rect(0,0,w,h)
  for(const p of items){
    if(p===self||!p.r||p.id===absent)continue
    mask.moveTo(p.x+p.r,p.y)
    mask.arc(p.x,p.y,p.r,0,Math.PI*2)
  }
  return mask
}
