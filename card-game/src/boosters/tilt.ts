import {clamp} from './pack.ts'

// Positive CSS rotation about Y brings the left edge towards the viewer.
export const tilt=(x:number,y:number)=>[(clamp(y)-.5)*22,(.5-clamp(x))*30]

export function bindTilt(box:HTMLButtonElement){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const svg=box.querySelector('svg')!
  const shine=box.querySelector<SVGEllipseElement>('#shine')!
  let frame=0,x=.5,y=.5
  function paint(){
    frame=0
    const [pitch,yaw]=tilt(x,y)
    svg.style.transform='rotateX('+pitch+'deg) rotateY('+yaw+'deg)'
    shine.setAttribute('cx',String(x*360))
    shine.setAttribute('cy',String(y*484))
    shine.style.opacity=String(Math.min(.54,Math.hypot(x-.5,y-.5)))
  }
  function reset(){
    cancelAnimationFrame(frame)
    x=y=.5
    paint()
  }
  box.addEventListener('pointermove',e=>{
    if(box.disabled||reduced.matches||e.pointerType!=='mouse')return
    const rect=box.getBoundingClientRect()
    x=clamp((e.clientX-rect.left)/rect.width)
    y=clamp((e.clientY-rect.top)/rect.height)
    if(!frame)frame=requestAnimationFrame(paint)
  })
  box.addEventListener('pointerleave',reset)
  box.addEventListener('pointercancel',reset)
  window.addEventListener('blur',reset)
  reduced.addEventListener('change',reset)
  return reset
}

export const isPreview=(ms:number,distance:number)=>ms>=350||distance>12

// Delegate to the fixed hit boxes. No window listeners accumulate between packs.
export function bindBacks(root:HTMLElement){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let active:HTMLButtonElement|undefined
  let press:{id:number,start:number,x:number,y:number,button:HTMLButtonElement}|undefined
  let suppress:HTMLButtonElement|undefined
  function clear(){
    active?.classList.remove('lit')
    active=undefined
  }
  function target(e:PointerEvent){
    return (e.target as Element).closest<HTMLButtonElement>('.slot.covered:enabled')
  }
  function aim(e:PointerEvent){
    const b=target(e)
    if(active!==b)clear()
    if(!b)return
    active=b
    const rect=b.getBoundingClientRect()
    const x=clamp((e.clientX-rect.left)/rect.width),y=clamp((e.clientY-rect.top)/rect.height)
    const [pitch,yaw]=reduced.matches?[0,0]:tilt(x,y)
    b.style.setProperty('--pitch',pitch+'deg')
    b.style.setProperty('--yaw',yaw+'deg')
    b.style.setProperty('--sx',x*100+'%')
    b.style.setProperty('--sy',y*100+'%')
    b.classList.add('lit')
  }
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return
    suppress=undefined
    const button=target(e)
    if(!button||e.pointerType==='mouse')return
    press={id:e.pointerId,start:e.timeStamp,x:e.clientX,y:e.clientY,button}
    button.setPointerCapture(e.pointerId)
    aim(e)
  })
  root.addEventListener('pointermove',e=>{
    if(e.isPrimary&&(e.pointerType==='mouse'||press?.id===e.pointerId))aim(e)
  })
  root.addEventListener('pointerout',e=>{
    if(!press&&active&&!active.contains(e.relatedTarget as Node|null))clear()
  })
  root.addEventListener('pointerup',e=>{
    if(!press||press.id!==e.pointerId)return
    if(isPreview(e.timeStamp-press.start,Math.hypot(e.clientX-press.x,e.clientY-press.y)))suppress=press.button
    press=undefined
    clear()
  })
  root.addEventListener('click',e=>{
    if(suppress&&e.detail&&suppress.contains(e.target as Node)){
      e.preventDefault()
      e.stopPropagation()
    }
    suppress=undefined
    clear()
  },true)
  root.addEventListener('contextmenu',e=>{if(press)e.preventDefault()})
  function cancel(){press=undefined;clear()}
  root.addEventListener('pointercancel',cancel)
  window.addEventListener('blur',cancel)
  return cancel
}
