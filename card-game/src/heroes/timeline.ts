export type Painter=(phase:number,seconds:number)=>boolean|void

// One clock. Frame speed only scales material motion, never a status demonstration.
export function frameClock(){
  let phase=0,seconds=0,previous:number|undefined,request=0,speed=1
  let painters:Painter[]=[]
  function tick(now:number){
    const elapsed=previous===undefined?0:(now-previous)/1000
    phase+=elapsed*speed
    seconds+=elapsed
    previous=now
    let running=false
    for(const paint of painters)if(paint(phase,seconds)!==false)running=true
    if(running)request=requestAnimationFrame(tick)
    else painters=[]
  }
  function sync(){
    cancelAnimationFrame(request)
    previous=undefined
    if(!document.hidden&&painters.length)request=requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange',sync)
  function update(next:Painter[],percent:number){
    painters=next
    speed=percent/100
    sync()
  }
  update.seconds=()=>seconds
  return update
}
