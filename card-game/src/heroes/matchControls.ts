import {MatchTrack,type Scenario} from '../animation/heroMatch.ts'
import {silence,unlockImpact} from '../audio.ts'
import {ranges} from '../ranges.ts'
import {matchFields,type Settings} from './settings.ts'
import {matchView} from './matchView.ts'
import {matchSound} from './matchSound.ts'

export function matchControls(current:()=>Settings,seconds:()=>number,render:()=>void,stage:HTMLElement){
  const track=new MatchTrack()
  const bar=document.querySelector<HTMLElement>('#matchBar')!
  const loop=document.querySelector<HTMLInputElement>('#matchLoop')!
  const toggle=bar.querySelector('button')!
  const replay=bar.querySelector<HTMLButtonElement>('[data-replay]')!
  const restore=bar.querySelector<HTMLButtonElement>('[data-restore]')!
  const actions=bar.querySelectorAll<HTMLButtonElement>('[data-action]')
  const sliders=ranges(document.querySelector('#matchRanges')!,matchFields,current)
  let solo=false
  let view:ReturnType<typeof matchView>|undefined
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&track.action)silence()
  })
  function cancel(){
    if(track.action)silence()
    track.cancel()
    stage.style.backgroundColor=''
  }
  function begin(action:Scenario){
    cancel()
    unlockImpact()
    track.start(action,seconds(),current())
    render()
  }
  toggle.onclick=()=>{cancel();solo=!solo;render()}
  for(const button of actions)button.onclick=()=>begin(button.dataset.action as Scenario)
  replay.onclick=()=>{if(track.action)begin(track.action)}
  restore.onclick=()=>{cancel();render()}
  const selects=(['entrance','death','victory'] as const).map(key=>{
    const select=document.querySelector<HTMLSelectElement>('#'+key)!
    select.oninput=()=>{current()[key]=select.value as Settings[typeof key]}
    return ()=>{select.value=current()[key]}
  })
  loop.oninput=()=>{current().matchLoop=loop.checked}
  return {
    cancel,
    sync(active:boolean,ready:boolean){
      document.body.classList.toggle('matchMode',active)
      if(!active)return
      loop.checked=current().matchLoop
      toggle.textContent=solo?'Два героя':'Один герой'
      for(const button of actions){
        button.hidden=button.hasAttribute('data-solo')!==solo
        button.disabled=!ready
      }
      restore.disabled=replay.disabled=!track.action
      for(const update of [...sliders,...selects])update()
    },
    painter(images:Map<string,HTMLImageElement>){
      const s=current()
      const draw=(view??=matchView(stage))(s,images,solo,track.action,seconds())
      return (phase:number,now:number)=>{
        const frame=track.sample(now,s.matchLoop,s.matchSpeed)
        for(const cue of frame.cues)matchSound(cue,s)
        return draw(frame,phase,now)
      }
    },
  }
}
