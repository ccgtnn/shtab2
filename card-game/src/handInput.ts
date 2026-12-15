import type {HandMotion} from './animation/hand'

type Gesture={
  select:(id:number)=>void
  aim:(id:number,event:PointerEvent)=>boolean
  end:(event?:PointerEvent)=>void
}

// Capture the pointer across gaps. A vertical pull from the lower row
// must not pick up the card it passes on its way to the battlefield.
export function handInput(field:HTMLElement,motion:HandMotion,bottom:()=>number,gesture:Gesture){
  let drag:{pointer:number,id:number,aiming:boolean}|undefined
  let crossing:{since:number,id:number}|undefined
  function point(e:PointerEvent){
    const rect=field.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  function cancel(){
    const aiming=drag?.aiming
    drag=undefined
    motion.inspect()
    if(aiming)gesture.end()
  }
  field.addEventListener('pointerdown',e=>{
    const {x,y}=point(e)
    if(y<bottom()||drag||!e.isPrimary||e.button!==0)return
    const id=motion.hit(x,y)
    if(id===undefined)return
    crossing=undefined
    drag={pointer:e.pointerId,id,aiming:false}
    field.setPointerCapture(e.pointerId)
    gesture.select(id)
    motion.inspect(id,e.pointerType!=='mouse')
  })
  field.addEventListener('pointermove',e=>{
    const {x,y}=point(e)
    if(!drag){
      if(e.pointerType==='mouse'&&!e.buttons)motion.inspect(y>=bottom()?motion.hit(x,y):undefined)
      return
    }
    if(drag.pointer!==e.pointerId)return
    e.stopImmediatePropagation()
    if(y<bottom()){
      if(crossing&&e.timeStamp-crossing.since>=150){
        drag.id=crossing.id
        gesture.select(drag.id)
      }
      crossing=undefined
      motion.inspect()
      drag.aiming=gesture.aim(drag.id,e)
      return
    }
    if(drag.aiming){
      drag.aiming=false
      gesture.end()
    }
    const id=motion.hit(x,y)
    if(id===undefined)return
    const source=motion.views.get(drag.id)?.to
    const next=motion.views.get(id)?.to
    if(source&&next&&next.y<source.y-source.height*.5){
      crossing??={since:e.timeStamp,id}
      crossing.id=id
      if(e.timeStamp-crossing.since<150){
        motion.inspect(id,motion.holding)
        return
      }
    }
    crossing=undefined
    if(id!==drag.id)gesture.select(id)
    drag.id=id
    motion.inspect(id,motion.holding)
  })
  field.addEventListener('pointerup',e=>{
    if(drag?.pointer!==e.pointerId)return
    const {aiming}=drag
    drag=undefined
    if(aiming)gesture.end(point(e).y<bottom()?e:undefined)
    if(aiming||e.pointerType!=='mouse')motion.inspect()
  })
  field.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)cancel()})
  field.addEventListener('pointercancel',e=>{if(drag?.pointer===e.pointerId)cancel()})
  field.addEventListener('pointerleave',()=>{if(!drag)cancel()})
  window.addEventListener('blur',cancel)
  return cancel
}
