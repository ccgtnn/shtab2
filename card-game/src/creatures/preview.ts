import {combatPlan} from './combat.ts'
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
  function pick(x:number,y:number){
    return slots.find(p=>Math.abs(x-p.x)<=p.r!&&Math.abs(y-p.y)<=p.r!)
  }
  let replay:((key:State)=>void)|undefined
  function render(mode:Mode,category:CategoryId,s:Settings,n:number,edits:Overrides,selected?:number,run?:Run){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(3,devicePixelRatio)
    if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr)
    if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr)
    c.setTransform(dpr,0,0,dpr,0,0)
    const items=arrange(mode,category,s,n,edits,w,h)
    const underlays:((time:number)=>void)[]=[]
    slots=mode==='field'?items:[]
    options=mode==='compare'?items:[]
    let demos:Demos={}
    let leader=true
    const draws=items.map((item,index)=>{
      const {x,y,s}=item
      const active=auraVisible(s)
      const scale=active&&item.r?Math.min(item.scale,item.r/172):item.scale
      if(active){
        const [left,top,right,bottom]=item.cell??[0,0,w,h]
        const room=Math.min(x-left,right-x,y-top,bottom-y-(item.label?22:0))
        const underlay=auraPaint(c,s,room/scale)
        const mask=new Path2D()
        if(!item.cell){
          mask.rect(0,0,w,h)
          for(const other of items){
            if(other===item||!other.r)continue
            mask.moveTo(other.x+other.r,other.y)
            mask.arc(other.x,other.y,other.r,0,Math.PI*2)
          }
        }
        underlays.push(phase=>{
          c.save()
          if(!item.cell)c.clip(mask,'evenodd')
          c.translate(x,y)
          c.scale(scale,scale)
          underlay(phase,item.id??index)
          c.restore()
        })
      }
      const density=Math.max(.75,Math.min(3,scale*dpr))
      const boost=smallBoost(scale)
      const icon=Math.min(1.3,boost)
      const plan=run&&(mode!=='field'||item.id===selected)?combatPlan(s,run.start):undefined
      const notify=plan&&leader
      if(notify)leader=false
      const build=(settings:Settings)=>surface(cache,images.get(s.face)!,{...settings,dropSize:s.dropSize*boost,
        poisonSize:s.poisonSize*icon,rattleSize:s.rattleSize*icon,rebirthSize:s.rebirthSize*icon},density,
        selected===undefined||mode!=='field'||selected===item.id?demos:{},clock.seconds())
      let paint=build(plan?.before??s)
      const after=plan?build(plan.after):undefined
      const reset=()=>{paint=build(s)}
      const draw=(phase:number)=>{
        c.save()
        c.translate(x,y)
        c.scale(scale,scale)
        const hit=plan&&run?plan.track.sample(clock.seconds(),run.loop):undefined
        if(hit?.contact&&notify)run?.contact(hit)
        const layer=hit&&hit.age>=0&&after?after:paint
        const slot=item.id??(category==='bleed'||category==='sleep'||category==='targets'?0:index)
        const playing=layer(c,phase,slot,hit)||!!hit?.running
        c.restore()
        if(item.label){
          c.font='14px Georgia'
          c.textAlign='center'
          c.fillStyle='#ffda97'
          c.fillText(item.label,x,item.bottom!,item.labelWidth)
        }
        if(item.id!==undefined&&item.id===selected){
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
      return {draw,reset}
    })
    replay=key=>{
      demos={[key]:{action:'play',start:clock.seconds()}}
      for(const item of draws)item.reset()
      cache.prune()
      if(!painting){painting=true;clock([tick],100)}
    }
    cache.prune()
    const running=items.some(({s})=>animates(s)||(auraVisible(s)&&s.auraSpeed>0)||(s.silence!=='off'&&s.chainSpeed>0)||(s.frame==='D'&&s.motion&&s.speed))
    paintFrame=phase=>{
      c.clearRect(0,0,w,h)
      if(mode==='field'){
        c.fillStyle='#b2dcff40'
        c.fillRect(.08*w,h/2,.84*w,1)
      }
      for(const underlay of underlays)underlay(phase)
      let active=running
      for(const item of draws)if(item.draw(phase))active=true
      return active
    }
    if(!painting){painting=true;clock([tick],100)}
  }
  return {render,pick,optionAt,seconds:clock.seconds,replay:(key:State)=>replay?.(key)}
}

function arrange(mode:Mode,category:CategoryId,s:Settings,n:number,edits:Overrides,w:number,h:number):Item[]{
  if(mode==='field'){
    const slots=field(w,innerHeight,n,s,edits)
    const reach=Math.max(...slots.map(p=>Math.abs(p.y-innerHeight/2)+p.r))
    const factor=Math.min(1,Math.max(1,h-12)/(2*reach))
    // Keep space for the wave without changing portraits or their hit areas when toggled.
    const margin=Math.min(...slots.map(p=>Math.abs(p.y-innerHeight/2)-p.r))*factor
    const shift=Math.max(0,Math.min(margin-3,reach*factor+slots[0].r*factor*.73-h/2))
    for(const p of slots){
      p.y=h/2+(p.y-innerHeight/2)*factor-Math.sign(p.y-innerHeight/2)*shift
      p.x=w/2+(p.x-w/2)*factor
      p.r*=factor
      p.scale*=factor
    }
    return slots
  }
  const wide=innerWidth>740&&innerWidth>innerHeight
  const variants=mode==='compare'?comparison(category,s,wide):[{s,label:''}]
  const strip=(isMark(category)||category==='aura')&&variants.length===3&&h<w*.68
  const cols=variants.length===1?1:strip?3:wide?(variants.length===6?3:variants.length):2
  const cw=w/cols,ch=h/Math.ceil(variants.length/cols)
  const room=Math.max(1,Math.min(cw,ch-(variants.length>1?24:0)))
  const limit=Math.max(variants.some(v=>auraVisible(v.s)&&v.s.auraStyle==='A')?263:0,...variants.map(v=>Math.max(180,extent(v.s)+6,auraVisible(v.s)?auraBounds(v.s).y+26:0)))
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
