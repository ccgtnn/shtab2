// Chromium can omit the compatibility click on the first tap after a fast drag.
// Own just the single-finger tap. Mouse, keyboard and assistive clicks stay native.
export function touchButton(button:HTMLButtonElement){
  let start:Touch|undefined
  function near(point:Touch){
    return start&&point.identifier===start.identifier&&
      Math.hypot(point.clientX-start.clientX,point.clientY-start.clientY)<=10
  }
  button.addEventListener('touchstart',e=>{
    start=e.touches.length===1?e.touches[0]:undefined
  },{passive:true})
  button.addEventListener('touchmove',e=>{
    if(e.touches.length!==1||!near(e.touches[0]))start=undefined
  },{passive:true})
  button.addEventListener('touchcancel',()=>{start=undefined})
  button.addEventListener('touchend',e=>{
    const point=e.changedTouches[0]
    const tap=!e.touches.length&&near(point)
    start=undefined
    if(!e.cancelable)return
    e.preventDefault()
    if(!tap)return
    const r=button.getBoundingClientRect()
    if(point.clientX>=r.left&&point.clientX<=r.right&&point.clientY>=r.top&&point.clientY<=r.bottom)button.click()
  },{passive:false})
}
