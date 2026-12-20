import type {CardInstance} from '../domain/cards.ts'
import {besideCursor,enlarged,slots,rowTransition,type Box,type HandArea} from './handLayout.ts'

type Pose=Box & {alpha:number}
type Flight={home?:Pose,card:CardInstance,pose:Pose,from:Pose,to:Pose,age:number,duration:number,draw:boolean}

function flight(card:CardInstance,from:Pose,to:Pose,duration:number,delay=0,draw=false):Flight{
  return {card,pose:from,from,to,duration,age:-delay,draw}
}

function deal(card:CardInstance,to:Pose,area:HandArea,delay:number){
  const start={x:area.w-to.width*.25,y:area.field*.74,width:to.width*.64,height:to.height*.64,alpha:0}
  return flight(card,start,to,510,delay,true)
}

function advance(view:Flight,dt:number){
  view.age+=dt
  const {from:a,to:b,age,duration,draw}=view
  if(age>=duration){view.pose=b;return}
  if(age<=0)return
  const t=age/duration
  const u=draw?1-(1-t)**3:t*t*(3-2*t)
  const arc=draw?Math.sin(Math.PI*t)*(1-t)*b.height*.48:0
  const settle=draw?Math.sin(Math.PI*Math.max(0,(t-.62)/.38))*b.width*.032:0
  view.pose={
    x:a.x+(b.x-a.x)*u-settle,y:a.y+(b.y-a.y)*u-arc+settle,
    width:a.width+(b.width-a.width)*u,height:a.height+(b.height-a.height)*u,
    alpha:a.alpha+(b.alpha-a.alpha)*(draw?Math.min(1,t*4):u),
  }
}

// The viewport may shrink during a preview, even on pause. Both endpoints
// must fit so that every interpolated rectangle also stays on screen.
function fit(p:Pose,{w,h}:HandArea):Pose{
  const scale=Math.min(1,w/p.width,h/p.height)
  const width=p.width*scale,height=p.height*scale
  return {...p,width,height,x:Math.max(width/2,Math.min(w-width/2,p.x)),
    y:Math.max(height/2,Math.min(h-height/2,p.y))}
}

export class HandMotion {
  private readonly previewBox?:(area:HandArea,anchor?:{x:number,y:number})=>Box
  constructor(previewBox?:HandMotion['previewBox']){this.previewBox=previewBox}
  readonly views=new Map<number,Flight>()
  readonly previews=new Map<number,Flight>()
  bursts:{pose:Pose,age:number}[]=[]
  private lifted?:number
  lift(id?:number){
    if(this.lifted===id||!this.area)return
    this.inspect()
    const places=slots(this.area,[...this.views.values()].filter(v=>v.to.alpha).length)
    let index=0
    for(const [key,v] of this.views){
      if(!v.to.alpha)continue
      const slot=places[index++]
      if(key!==id&&key!==this.lifted)continue
      const y=key===id?this.area.field+slot.height*.25:slot.y
      this.views.set(key,flight(v.card,v.pose,{...slot,y,alpha:1},150))
    }
    this.lifted=id
  }
  get raised(){return this.lifted}
  onConsume?:(item:CardInstance,origin:Pose)=>void
  consume(id:number){
    const v=this.views.get(id)
    if(!v)return
    this.onConsume?.(v.card,{...v.pose})
    this.bursts.push({pose:v.pose,age:0})
    if(this.focused===id||this.hold?.id===id)this.inspect()
    this.views.delete(id)
    this.previews.delete(id)
    if(this.lifted===id)this.lifted=undefined
  }
  private area?:HandArea
  private hold?:{id:number,left:number}
  private focused?:number
  hovered?:number
  private anchor?:{x:number,y:number}
  get inspected(){return this.focused}
  get pinned(){return this.anchor!==undefined}
  insidePreview(x:number,y:number){
    const box=this.focused===undefined?undefined:this.previews.get(this.focused)?.to
    return !!box&&Math.abs(x-box.x)<=box.width/2&&Math.abs(y-box.y)<=box.height/2
  }
  private target(area:HandArea,x:number){
    if(this.previewBox)return this.previewBox(area,this.anchor)
    return this.anchor?besideCursor(area,this.anchor.x,this.anchor.y):enlarged(area,x)
  }
  get active(){
    if(this.hold||this.bursts.length)return true
    for(const layer of [this.views,this.previews]){
      for(const v of layer.values())if(v.age<v.duration)return true
    }
    return false
  }
  // Keep the slot as the return target while the card follows the pointer.
  raiseTo(id:number,x:number,y:number){
    const v=this.views.get(id)
    if(!v)return
    const duration=v.card.card.profile?.motion?.liftMs
    if(!duration){this.dragTo(id,x,y);return}
    const home=v.to
    this.views.set(id,{...flight(v.card,v.pose,{...home,x,y},duration),home})
  }
  dragTo(id:number,x:number,y:number){
    const v=this.views.get(id)
    if(!v)return
    v.pose={...v.to,x,y}
    v.age=v.duration
  }
  returnToSlot(id:number){
    const v=this.views.get(id)
    if(v)this.views.set(id,flight(v.card,v.pose,v.home??v.to,180))
  }
  // Measured slots stay fixed on resize. Only newly dealt cards fly in.
  place(cards:readonly CardInstance[],area:HandArea,boxes:readonly Box[],reflow=false,drawFrom=cards.length){
    this.inspect()
    const previous=reflow?new Map(this.views):undefined
    this.views.clear()
    this.previews.clear()
    this.bursts=[]
    this.lifted=this.hovered=undefined
    this.area=area
    boxes.forEach((box,i)=>{
      const pose={...box,alpha:1}
      const from=previous?.get(cards[i].id)?.pose
      this.views.set(cards[i].id,i>=drawFrom?deal(cards[i],pose,area,65+52*(i-drawFrom)):flight(cards[i],from?fit(from,area):pose,pose,from?rowTransition:0))
    })
  }
  sync(cards:readonly CardInstance[],area:HandArea){
    this.area=area
    const places=slots(area,cards.length)
    let delay=65
    cards.forEach((card,i)=>{
      const to={...places[i],alpha:1}
      if(card.id===this.lifted)to.y=area.field+to.height*.25
      const old=this.views.get(card.id)
      if(old){
        if(old.to.x!==to.x||old.to.y!==to.y||old.to.width!==to.width){
          const duration=area.columns===5&&old.to.y!==to.y?rowTransition:320
          this.views.set(card.id,flight(card,old.pose,to,duration,0,old.draw&&old.age<old.duration))
        }
      }else{
        this.views.set(card.id,deal(card,to,area,delay))
        delay+=52
      }
    })
    for(const [id,v] of this.views){
      if(!v.to.alpha||cards.some(c=>c.id===id))continue
      if(this.hold?.id===id||this.focused===id)this.inspect(undefined)
      const p=v.pose
      if(!p.alpha)this.views.delete(id)
      else this.views.set(id,flight(v.card,p,{...p,alpha:0,y:p.y+10,width:p.width*.75,height:p.height*.75},180))
    }
    for(const [id,v] of this.previews){
      const slot=this.views.get(id)?.to
      if(!slot)continue
      const to=v.to.alpha?{...this.target(area,slot.x),alpha:1}:{...slot,alpha:0}
      this.previews.set(id,this.anchor&&v.to.alpha?flight(v.card,to,to,0):
        flight(v.card,fit(v.pose,area),fit(to,area),190))
    }
  }
  hit(x:number,y:number){
    for(const [id,{pose:p,to}] of this.views){
      if(to.alpha&&p.alpha>.5&&Math.abs(x-p.x)<=p.width/2&&Math.abs(y-p.y)<=p.height/2)return id
    }
  }
  inspect(id?:number,hold=false,anchor?:{x:number,y:number}){
    if(hold&&id!==undefined){
      if(!this.hold)this.hold={id,left:180}
      else this.hold.id=id
      return
    }
    this.hold=undefined
    if(this.focused===id)return
    const previous=this.focused
    if(this.anchor&&previous!==undefined)this.previews.delete(previous)
    this.anchor=anchor
    this.focused=id
    if(previous!==undefined){
      const old=this.previews.get(previous),slot=this.views.get(previous)
      if(old&&slot)this.previews.set(previous,flight(old.card,old.pose,{...slot.to,alpha:0},180))
    }
    if(id===undefined||!this.area)return
    const view=this.views.get(id)
    if(!view)return
    const from=this.previews.get(id)?.pose??{...view.pose,alpha:0}
    const to={...this.target(this.area,view.to.x),alpha:1}
    this.previews.set(id,anchor?flight(view.card,to,to,0):flight(view.card,fit(from,this.area),to,view.card.card.profile?.motion?.liftMs??220))
  }
  get holding(){return !!this.hold}
  advance(dt:number){
    if(this.bursts.length)this.bursts=this.bursts.filter(b=>(b.age+=dt)<460)
    for(const layer of [this.views,this.previews]){
      for(const [id,v] of layer){
        if(v.age<v.duration)advance(v,dt)
        if(v.age>=v.duration&&!v.to.alpha)layer.delete(id)
      }
    }
    if(this.hold){
      this.hold.left-=dt
      if(this.hold.left<=0){
        const {id,left}=this.hold
        this.inspect(id)
        const view=this.previews.get(id)
        if(view)advance(view,-left)
      }
    }
  }
}
