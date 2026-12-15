import {Reaction,cloakLevel,type Frame} from '../animation/reaction.ts'
import {play,playAbsorb,unlockImpact} from '../audio.ts'
import {ArmorAudio} from '../armorAudio.ts'
import bank from './armor.mp3?inline'
import {ranges} from '../ranges.ts'
import {reactions,armorFields,reactionFields,criticalFields,cloakFields,type Settings} from './settings.ts'

export function reactionControls(current:()=>Settings,seconds:()=>number,render:()=>void){
  const track=new Reaction()
  const armor=new ArmorAudio(bank)
  const error=document.querySelector<HTMLElement>('#audioError')!
  let output:ReturnType<typeof unlockImpact>
  function failed(){error.hidden=false}
  function listen(cue:'guard'|'break'|'pierce',settings:Settings){
    error.hidden=true
    if(output)void armor.play(output,cue,settings).catch(failed)
    else failed()
  }
  const input=(id:string)=>document.querySelector<HTMLInputElement>('#'+id)!
  const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
  const action=document.querySelector<HTMLSelectElement>('#action')!
  const preview=document.querySelector<HTMLElement>('#healthPreview')!
  function showHealth({hp,maxHP}:Pick<Settings,'hp'|'maxHP'>){
    const text='Здоровье '+hp+' / '+maxHP
    if(preview.textContent!==text)preview.textContent=text
  }
  const loop=input('loopReaction')
  const updates=[
    ...ranges(document.querySelector('#armorRanges')!,armorFields,current),
    ...ranges(document.querySelector('#reactionRanges')!,reactionFields,current),
    ...ranges(document.querySelector('#criticalRanges')!,criticalFields,current),
    ...ranges(document.querySelector('#cloakRanges')!,cloakFields,current),
  ]
  for(const [id,title] of Object.entries(reactions))action.add(new Option(title,id))
  let frame:Frame|undefined
  let from=Number(current().cloak),start=seconds()
  const level=(now:number)=>cloakLevel(from,Number(current().cloak),(now-start)*current().cloakSpeed/100)
  function begin(){
    output=unlockImpact()
    track.start(current(),seconds())
    if(output&&current().armorVolume&&track.plan?.material==='metal')void armor.prepare(output).catch(failed)
    render()
  }
  function cancel(){
    armor.stop()
    loop.checked=false
    track.cancel()
    frame=undefined
  }
  function restore(){cancel();render()}
  button('apply').onclick=button('again').onclick=begin
  button('undo').onclick=button('restoreStats').onclick=restore
  loop.oninput=e=>{
    e.stopPropagation()
    if(loop.checked)begin()
    else restore()
  }
  action.oninput=()=>{current().reaction=action.value as Settings['reaction'];cancel()}
  for(const [id,cue,key] of [['listenGuard','guard','guardVoice'],['listenBreak','break','breakVoice']] as const){
    const select=document.querySelector<HTMLSelectElement>('#'+key)!
    for(const variant of ['A','B','C'] as const){
      const sample=document.createElement('button')
      sample.type='button'
      sample.textContent='▶ '+variant
      sample.title='Прослушать '+select.querySelector('option[value='+variant+']')!.textContent
      sample.setAttribute('aria-label',sample.title)
      sample.onclick=()=>{
        output=unlockImpact()
        listen(cue,{...current(),[key]:variant})
      }
      document.querySelector('#'+id)!.append(sample)
    }
  }
  for(const key of ['hitStyle','cloakStyle','guardVoice','breakVoice'] as const){
    const select=document.querySelector<HTMLSelectElement>('#'+key)!
    select.oninput=()=>{
      current()[key]=select.value as Settings[typeof key]
      if(key==='hitStyle')cancel()
    }
    updates.push(()=>{select.value=current()[key]})
  }
  input('critical').oninput=()=>{current().critical=input('critical').checked}
  input('cloak').oninput=()=>{
    const now=seconds()
    from=level(now)
    start=now
    current().cloak=input('cloak').checked
  }
  return {
    reset(){cancel();from=Number(current().cloak);start=seconds()},
    cancel,
    sync(ready:boolean){
      const s=current()
      armor.setVolume(s.armorVolume)
      showHealth(frame?.stats??s)
      action.value=s.reaction
      input('critical').checked=s.critical
      input('cloak').checked=s.cloak
      button('apply').textContent=reactions[s.reaction]
      button('apply').disabled=loop.disabled=!ready
      button('again').disabled=button('undo').disabled=button('restoreStats').disabled=!track.plan
      updates.forEach(update=>update())
    },
    animation(){
      const s=current()
      if(!track.plan&&!s.cloak&&!level(seconds())&&!(s.critical&&s.hp<=s.criticalAt))return
      return {
        plan:track.plan,
        level,
        frame:()=>frame,
        advance(_:number,now:number){
          frame=track.sample(now,loop.checked)
          if(frame)showHealth(frame.stats)
          if(frame?.sound==='hit')play(frame,true)
          else if(frame?.sound==='absorb')playAbsorb(s.armorVolume)
          else if(frame?.sound)listen(frame.sound,s)
          return false
        },
      }
    },
  }
}
