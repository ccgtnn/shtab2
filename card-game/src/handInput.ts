import type {HandMotion} from './animation/hand'

// Keep the pointer captured while crossing gaps or moving between rows.
export function handInput(field:HTMLElement,motion:HandMotion,bottom:()=>number,select:(id:number)=>void){
  let pointer:number|undefined
  function point(e:PointerEvent){
    const rect=field.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  function cancel(){
    pointer=undefined
    motion.inspect()
  }
  field.addEventListener('pointerdown',e=>{
    const {x,y}=point(e)
    if(y<bottom())return
    if(pointer!==undefined||!e.isPrimary)return
    const id=motion.hit(x,y)
    if(id===undefined)return
    pointer=e.pointerId
    field.setPointerCapture(pointer)
    select(id)
    motion.inspect(id,e.pointerType!=='mouse')
  })
  field.addEventListener('pointermove',e=>{
    if(pointer!==undefined?pointer!==e.pointerId:e.pointerType!=='mouse'||!!e.buttons)return
    const {x,y}=point(e)
    const id=y>=bottom()?motion.hit(x,y):undefined
    if(id!==undefined){
      if(pointer!==undefined)select(id)
      motion.inspect(id,motion.holding)
    }else if(pointer===undefined||y<bottom())motion.inspect()
    if(pointer===e.pointerId)e.stopImmediatePropagation()
  })
  field.addEventListener('pointerup',e=>{
    if(pointer!==e.pointerId)return
    pointer=undefined
    if(e.pointerType!=='mouse')motion.inspect()
  })
  field.addEventListener('lostpointercapture',e=>{if(pointer===e.pointerId)cancel()})
  field.addEventListener('pointercancel',e=>{if(pointer===e.pointerId)cancel()})
  field.addEventListener('pointerleave',()=>{if(pointer===undefined)cancel()})
  window.addEventListener('blur',cancel)
  return cancel
}
