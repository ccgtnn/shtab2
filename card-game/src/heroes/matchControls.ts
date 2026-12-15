import {MatchTrack,type Scenario} from '../animation/heroMatch.ts'
import {unlockImpact} from '../audio.ts'
import {ranges} from '../ranges.ts'
import {matchFields,matchAudioFields,type Settings} from './settings.ts'
import {matchView} from './matchView.ts'
import {MatchSound} from './matchSound.ts'
import bank from './match.mp3?inline'

export function matchControls(current:()=>Settings,seconds:()=>number,render:()=>void,stage:HTMLElement){
  const track=new MatchTrack()
  const sound=new MatchSound(bank)
  const error=document.querySelector<HTMLElement>('#matchAudioError')!
  function failed(){error.hidden=false}
  function connect(){
    const output=unlockImpact()
    sound.connect(output)
    error.hidden=!!output
  }
  const bar=document.querySelector<HTMLElement>('#matchBar')!
  const loop=document.querySelector<HTMLInputElement>('#matchLoop')!
  const toggle=bar.querySelector('button')!
  const replay=bar.querySelector<HTMLButtonElement>('[data-replay]')!
  const restore=bar.querySelector<HTMLButtonElement>('[data-restore]')!
  const actions=bar.querySelectorAll<HTMLButtonElement>('[data-action]')
  const sliders=[
    ...ranges(document.querySelector('#matchRanges')!,matchFields,current),
    ...ranges(document.querySelector('#musicRanges')!,matchAudioFields,current),
  ]
  let solo=false
  let view:ReturnType<typeof matchView>|undefined
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)sound.stop()
  })
  function cancel(){
    sound.stop()
    track.cancel()
    stage.style.backgroundColor=''
  }
  function begin(action:Scenario){
    cancel()
    connect()
    track.start(action,seconds(),current())
    render()
  }
  toggle.onclick=()=>{cancel();solo=!solo;render()}
  for(const button of actions)button.onclick=()=>begin(button.dataset.action as Scenario)
  replay.onclick=()=>{if(track.action)begin(track.action)}
  restore.onclick=()=>{cancel();render()}
  const selects=(['entrance','death','victory'] as const).map(key=>{
    const field=`${key}Voice` as const
    const voice=document.querySelector<HTMLSelectElement>('#'+field)!
    voice.oninput=()=>{current()[field]=voice.value as Settings[typeof field]}
    const row=document.createElement('div')
    row.className='audition'
    for(const variant of ['A','B','C'] as const){
      const sample=document.createElement('button')
      sample.type='button'
      sample.textContent='▶ '+variant
      sample.title='Прослушать '+voice.querySelector('option[value='+variant+']')!.textContent
      sample.setAttribute('aria-label',sample.title)
      sample.onclick=()=>{connect();restore.disabled=false;void sound.preview(key,variant).catch(failed)}
      row.append(sample)
    }
    voice.closest('label')!.after(row)
    const select=document.querySelector<HTMLSelectElement>('#'+key)!
    select.oninput=()=>{current()[key]=select.value as Settings[typeof key]}
    return ()=>{select.value=current()[key];voice.value=current()[field]}
  })
  loop.oninput=()=>{current().matchLoop=loop.checked}
  return {
    cancel,
    sync(active:boolean,ready:boolean){
      document.body.classList.toggle('matchMode',active)
      if(!active)return
      sound.setVolume(current().matchVolume)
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
        for(const cue of frame.cues)sound.cue(cue,s[`${cue.effect}Voice`])?.catch(failed)
        return draw(frame,phase,now)
      }
    },
  }
}
