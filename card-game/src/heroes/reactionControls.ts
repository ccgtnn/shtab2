import {Reaction,cloakLevel,type Frame} from '../animation/reaction.ts'
import {play,playArmor,unlockImpact} from '../audio.ts'
import {ranges} from '../ranges.ts'
import {reactions,reactionFields,criticalFields,cloakFields,type Settings} from './settings.ts'

export function reactionControls(current:()=>Settings,seconds:()=>number,render:()=>void){
  const track=new Reaction()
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
    ...ranges(document.querySelector('#reactionRanges')!,reactionFields,current),
    ...ranges(document.querySelector('#criticalRanges')!,criticalFields,current),
    ...ranges(document.querySelector('#cloakRanges')!,cloakFields,current),
  ]
  for(const [id,title] of Object.entries(reactions))action.add(new Option(title,id))
  let frame:Frame|undefined
  let from=Number(current().cloak),start=seconds()
  const level=(now:number)=>cloakLevel(from,Number(current().cloak),(now-start)*current().cloakSpeed/100)
  function begin(){
    unlockImpact()
    track.start(current(),seconds())
    render()
  }
  function cancel(){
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
  for(const key of ['hitStyle','cloakStyle'] as const){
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
          else if(frame?.sound)playArmor(frame.sound)
          return false
        },
      }
    },
  }
}
