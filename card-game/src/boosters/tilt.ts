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
