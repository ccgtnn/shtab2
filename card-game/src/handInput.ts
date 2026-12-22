import type {HandMotion} from './animation/hand'

type Gesture={
  togglePreview?:boolean
  carry?:(id:number,event:PointerEvent)=>void
  select:(id:number)=>void
  aim:(id:number,event:PointerEvent)=>boolean
  end:(event?:PointerEvent)=>void
}

// Capture the pointer across gaps. A vertical pull from the lower row
// must not pick up the card it passes on its way to the battlefield.
export function handInput(field:HTMLElement,motion:HandMotion,bottom:()=>number,gesture:Gesture,render:()=>void=()=>{}){
  let drag:{pointer:number,id:number,aiming:boolean,x:number,y:number}|undefined
  let crossing:{x:number,y:number}|undefined
  let menuPoint:{x:number,y:number}|undefined
  function point(e:MouseEvent){
    const rect=field.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  function hover(id?:number){
    if(motion.hovered===id)return
    motion.hovered=id
    render()
  }
  function dismiss(){
    if(!motion.pinned)return
    motion.inspect()
    render()
  }
  function cancel(){
    const active=drag&&(drag.aiming||gesture.carry)
    drag=undefined
    motion.hovered=undefined
    motion.inspect()
    if(active)gesture.end()
  }
  window.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()})
  // With multiple mouse buttons, pointerup only fires on the final release.
  window.addEventListener('mouseup',e=>{if(!gesture.togglePreview&&e.button===2)dismiss()},true)
  window.addEventListener('pointerdown',e=>{
    if(motion.pinned&&!field.contains(e.target as Node))dismiss()
  },true)
  field.addEventListener('contextmenu',e=>{
    const {x,y}=point(e)
    // A native menu can fire after release has closed the preview.
    const closed=menuPoint&&Math.hypot(menuPoint.x-x,menuPoint.y-y)<2
    menuPoint=undefined
    if(closed||motion.insidePreview(x,y)||(y>=bottom()&&motion.hit(x,y)!==undefined))e.preventDefault()
  })
  field.addEventListener('pointerdown',e=>{
    const {x,y}=point(e)
    menuPoint=undefined
    if(drag||!e.isPrimary)return
    const id=y>=bottom()?motion.hit(x,y):undefined
    const inside=motion.pinned&&motion.insidePreview(x,y)
    if(e.button===2&&e.pointerType==='mouse'){
      if(gesture.togglePreview&&motion.pinned){
        menuPoint={x,y}
        dismiss()
        e.stopImmediatePropagation()
        return
      }
      if(inside)menuPoint={x,y}
      if(!motion.pinned&&id!==undefined){
        if(!gesture.togglePreview)field.setPointerCapture(e.pointerId)
        motion.inspect(id,false,{x,y})
        render()
      }
      if(inside||id!==undefined)e.stopImmediatePropagation()
      return
    }
    if(inside){
      e.stopImmediatePropagation()
      return
    }
    dismiss()
    if(e.button!==0)return
    if(id===undefined)return
    crossing=undefined
    drag={pointer:e.pointerId,id,aiming:false,x,y}
    field.setPointerCapture(e.pointerId)
    gesture.select(id)
    gesture.carry?.(id,e)
    if(e.pointerType!=='mouse')motion.inspect(id,true)
  })
  field.addEventListener('pointermove',e=>{
    const {x,y}=point(e)
    if(!drag){
      if(e.pointerType==='mouse'&&!e.buttons)hover(y>=bottom()&&!motion.insidePreview(x,y)?motion.hit(x,y):undefined)
      return
    }
    if(drag.pointer!==e.pointerId)return
    e.stopImmediatePropagation()
    if(y<bottom()){
      crossing=undefined
      hover()
      motion.inspect()
      drag.aiming=gesture.aim(drag.id,e)
      return
    }
    if(drag.aiming){
      drag.aiming=false
      gesture.end()
    }
    if(gesture.carry&&motion.inspected===undefined){
      // The tolerance keeps a stationary touch eligible for inspection, never delays pickup.
      if(motion.holding&&Math.hypot(x-drag.x,y-drag.y)>6)motion.inspect()
      gesture.carry(drag.id,e)
      return
    }
    // Mouse drags keep the pressed card. Touch can slide between previews.
    if(e.pointerType==='mouse')return
    const id=motion.hit(x,y)
    if(id===undefined)return
    const source=motion.views.get(drag.id)?.to
    const next=motion.views.get(id)?.to
    if(source&&next&&next.y<source.y-source.height*.5){
      // Only a deliberate sideways slide in this row changes the selection.
      crossing??={x,y}
      const dx=Math.abs(x-crossing.x)
      if(dx<source.width*.4||dx<=Math.abs(y-crossing.y))return
    }
    crossing=undefined
    if(id!==drag.id)gesture.select(id)
    drag.id=id
    motion.inspect(id,motion.holding)
  })
  field.addEventListener('pointerup',e=>{
    if(e.pointerType==='mouse'&&motion.pinned){if(!gesture.togglePreview)dismiss();return}
    if(drag?.pointer!==e.pointerId)return
    const {id,aiming}=drag
    drag=undefined
    motion.inspect()
    // Fast flicks may reach the target between the last move and pointerup.
    const above=point(e).y<bottom()
    if(aiming||(above&&gesture.aim(id,e)))gesture.end(above?e:undefined)
    else if(gesture.carry)gesture.end()
    if(above)hover()
  })
  field.addEventListener('lostpointercapture',e=>{if(!gesture.togglePreview&&e.pointerType==='mouse')dismiss();if(drag?.pointer===e.pointerId)cancel()})
  field.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')dismiss();if(drag?.pointer===e.pointerId)cancel()})
  field.addEventListener('pointerleave',()=>hover())
  window.addEventListener('blur',()=>{cancel();render()})
  return cancel
}
