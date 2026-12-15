import {Change,type ChangeFrame} from '../animation/heroChange.ts'
import {ranges} from '../ranges.ts'
import {changeFields,changes,type Settings} from './settings.ts'

type Face=Settings['face']
export const opposite=(face:Face)=>face==='serafina'?'irga':'serafina'

export function changeControls(current:()=>Settings,seconds:()=>number,render:()=>void,
  stage:HTMLElement,portrait:HTMLSelectElement){
  const track=new Change<Face>()
  const section=document.querySelector<HTMLElement>('#change')!
  const style=section.querySelector('select')!
  const loop=section.querySelector<HTMLInputElement>('[type=checkbox]')!
  const [start,replay,cancel]=section.querySelectorAll('button')
  const sliders=ranges(section.querySelector<HTMLElement>('.parameters')!,changeFields,current)
  const duration=section.querySelector<HTMLInputElement>('[type=range]')!
  let frame:ChangeFrame<Face>|undefined
  let ready=false
  for(const [key,title] of Object.entries(changes))style.add(new Option(key+' · '+title,key))
  style.oninput=()=>{current().changeKind=style.value as Settings['changeKind']}
  function begin(){
    const s=current()
    if(ready&&track.start(s.face,opposite(s.face),s.changeKind,seconds()))render()
  }
  function reset(){
    track.reset()
    loop.checked=false
    clear()
  }
  function clear(){
    frame=undefined
    stage.style.backgroundColor=''
  }
  function sync(){
    style.value=current().changeKind
    start.disabled=loop.disabled=!ready
    start.disabled||=track.running
    duration.disabled=style.disabled=track.running
    cancel.disabled=!track.running
    replay.disabled=!track.canReplay
    sliders.forEach(update=>update())
  }
  start.onclick=begin
  replay.onclick=()=>{if(track.replay(current().face,seconds()))render()}
  cancel.onclick=()=>{
    track.cancel()
    loop.checked=false
    clear()
    render()
  }
  loop.oninput=e=>{
    e.stopPropagation()
    if(loop.checked)begin()
  }
  return {
    reset,
    sync(loaded:boolean){ready=loaded;sync()},
    transfer(images:Map<string,HTMLImageElement>){
      if(!track.running)return
      return {other:images.get(opposite(current().face))!,frame:()=>frame}
    },
    advance(now:number){
      if(!track.running)return
      const s=current()
      frame=track.advance(now,s,loop.checked)!
      if(frame.changed){
        s.face=frame.face
        portrait.value=s.face
      }
      stage.style.backgroundColor=frame.energy?'rgba(0,0,0,'+frame.energy*s.dimming/100+')':''
      if(!frame.running)sync()
    },
  }
}
