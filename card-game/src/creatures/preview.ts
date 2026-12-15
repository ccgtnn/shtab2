import {frameClock} from '../heroes/timeline.ts'
import {positions} from '../scene/layout.ts'
import {extent} from '../scene/creature/geometry.ts'
import {surface} from '../scene/creature/render.ts'
import {animates} from '../scene/creature/legend.ts'
import {frames,styles,compareRarity,type Settings} from './settings.ts'
import {field,type Overrides} from './field.ts'

export type Mode='game'|'large'|'frames'|'stats'|'rarity'|'field'
type Item={x:number,y:number,scale:number,s:Settings,id?:number,label?:string,bottom?:number,labelWidth?:number}
export function preview(canvas:HTMLCanvasElement,images:Map<string,HTMLImageElement>){
  const clock=frameClock()
  const cache=new Map<string,ReturnType<typeof surface>>()
  const c=canvas.getContext('2d')!
  let slots:ReturnType<typeof field>=[]
  function pick(x:number,y:number){
    return slots.find(p=>Math.abs(x-p.x)<=p.r&&Math.abs(y-p.y)<=p.r)
  }
  function render(mode:Mode,s:Settings,n:number,edits:Overrides,selected?:number){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(3,devicePixelRatio)
    canvas.width=Math.round(w*dpr)
    canvas.height=Math.round(h*dpr)
    c.scale(dpr,dpr)
    const items:Item[]=[]
    slots=[]
    if(mode==='field'){
      // Crop the unused hero zones while retaining the arena pitch and stagger.
      slots=field(w,innerHeight,n,s,edits)
      const reach=Math.max(...slots.map(p=>Math.abs(p.y-innerHeight/2)+p.r))
      const factor=Math.min(1,Math.max(1,h-12)/(2*reach))
      for(const p of slots){
        p.y=h/2+(p.y-innerHeight/2)*factor
        p.x=w/2+(p.x-w/2)*factor
        p.r*=factor
        p.scale*=factor
        items.push(p)
      }
    }else{
      const variants=mode==='rarity'?compareRarity(s):mode==='frames'?Object.entries(frames).map(([frame,name])=>({
        s:{...s,frame:frame as Settings['frame']},label:frame+' · '+name})):
        mode==='stats'?Object.entries(styles).map(([style,name])=>({
          s:{...s,style:style as Settings['style']},label:style+' · '+name})):[{s,label:''}]
      const cols=variants.length===1?1:w>h*1.65?variants.length:2
      const cw=w/cols,ch=h/Math.ceil(variants.length/cols)
      const room=Math.max(1,Math.min(cw,ch-(variants.length>1?24:0)))
      const limit=Math.max(...variants.map(v=>Math.max(180,extent(v.s)+6)))
      const r=positions(innerWidth,innerHeight,1,0)[0].r
      const scale=Math.min(room/(2*limit),(mode==='game'?r/160:room/450)*s.size/100)
      variants.forEach((v,i)=>{
        const row=Math.floor(i/cols)
        const count=Math.min(cols,variants.length-row*cols)
        items.push({...v,scale,x:w/2+(i%cols-(count-1)/2)*cw,y:(row+.5)*ch-(v.label?10:0),bottom:(row+1)*ch-7,labelWidth:cw-6})
      })
    }
    const active=new Set<string>()
    const draws=items.map(item=>{
      const {x,y,scale,s}=item
      const density=Math.max(.75,Math.min(3,scale*dpr))
      const key=JSON.stringify([density,s])
      active.add(key)
      if(!cache.has(key))cache.set(key,surface(images.get(s.face)!,s,density,images.get('cards/legend')!))
      const paint=cache.get(key)!
      return (phase:number)=>{
        c.save()
        c.translate(x,y)
        c.scale(scale,scale)
        paint(c,phase)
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
          const r=slots.find(p=>p.id===selected)!.r
          c.beginPath()
          c.roundRect(x-r,y-r,2*r,2*r,10)
          c.stroke()
          c.setLineDash([])
        }
      }
    })
    for(const key of cache.keys())if(!active.has(key))cache.delete(key)
    const running=items.some(({s})=>animates(s)||(s.frame==='D'&&s.motion&&s.speed))
    clock([phase=>{
      c.clearRect(0,0,w,h)
      if(mode==='field'){
        c.fillStyle='#b2dcff40'
        c.fillRect(.08*w,h/2,.84*w,1)
      }
      for(const draw of draws)draw(phase)
      return running
    }],100)
  }
  return {render,pick}
}
