import {arrival} from '../animation/summon.ts'
import {summonPlan} from '../animation/cardSummon.ts'
import {summonNames,type SummonChoice} from '../domain/summon.ts'
import type {Card} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'
import {face} from '../summon/effects.ts'
import {playback} from '../summon/cardPlayback.ts'
import type {CardArt} from '../workshop/cardArt.ts'

export function summonFields(art:CardArt,el:(id:string)=>HTMLElement,commit:(edit:Edit)=>void){
  const player=playback(art)
  const select=(id:string)=>el(id) as HTMLSelectElement
  const visual=select('summonVisual'),sound=select('summonSound')
  const canvas=el('summonPreview') as HTMLCanvasElement,c=canvas.getContext('2d')!
  const button=el('replaySummon')
  let current:Card,frame=0,revision=0
  function stop(){
    revision++
    cancelAnimationFrame(frame)
    player.stop()
    c.clearRect(0,0,640,480)
    button.textContent='▶　Посмотреть призыв'
  }
  for(const field of [visual,sound]){
    for(const [id,name] of Object.entries(summonNames))field.add(new Option(id+' · '+name,id))
    field.add(new Option(field===visual?'Без анимации':'Без звука','off'))
    field.onchange=()=>{
      const v=visual.value as SummonChoice,s=sound.value as SummonChoice
      commit({summon:v||s?{...(v?{visual:v}:{}),...(s?{sound:s}:{})}:undefined})
    }
  }
  function still(image:HTMLImageElement){
    c.clearRect(0,0,640,480)
    c.save();c.translate(320,280);face(c,image,92,'#d6b574');c.restore()
  }
  button.onclick=async()=>{
    stop()
    const id=revision,card=current,plan=summonPlan(card.profile?.summon)
    button.textContent='Загрузка…'
    try{
      await Promise.all([art.thumbnail(card.art).decode(),plan.sound==='off'?undefined:player.prepare()])
      if(id!==revision)return
      const source=art.surfaceFor(card).source
      const pose={x:320,y:280,r:100}
      const a=arrival({card,pose},{card,id:-1,x:320,y:292,width:176,height:268,angle:0},plan.variant,plan.duration)
      button.textContent='↻　Повторить'
      let last=performance.now()
      function paint(now:number){
        const dt=Math.min(80,Math.max(0,now-last))
        last=now
        player.sound(a,dt)
        a.elapsed+=dt
        if(plan.hidden||a.elapsed>=a.duration)still(source.image)
        else{c.clearRect(0,0,640,480);player.draw(c,a,source)}
        if(a.elapsed<a.duration)frame=requestAnimationFrame(paint)
      }
      frame=requestAnimationFrame(paint)
    }catch{if(id===revision)button.textContent='Ошибка · повторить'}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  return {stop,show(card:Card){
    stop()
    current=card
    const available=card.kind==='creature'&&!card.token
    el('summonControls').hidden=!available
    el('summonNotice').hidden=available
    if(!available)return
    const id=revision
    visual.value=card.profile?.summon?.visual??''
    sound.value=card.profile?.summon?.sound??''
    const image=art.thumbnail(card.art)
    image.decode().then(()=>{if(id===revision)still(image)}).catch(()=>{})
  }}
}
