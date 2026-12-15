// Keep a single phase across view changes, pauses and speed changes.
export function frameClock(){
  let time=0,previous:number|undefined,request=0,speed=1
  let painters:((time:number)=>void)[]=[]
  function tick(now:number){
    if(previous!==undefined)time+=(now-previous)*speed/1000
    previous=now
    for(const paint of painters)paint(time)
    request=requestAnimationFrame(tick)
  }
  function sync(){
    cancelAnimationFrame(request)
    previous=undefined
    if(!document.hidden&&painters.length)request=requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange',sync)
  return (next:typeof painters,percent:number)=>{
    painters=next
    speed=percent/100
    sync()
  }
}
