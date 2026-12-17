import {arrival} from '../animation/summon.ts'
import {summonPlan} from '../animation/cardSummon.ts'
import {summonNames} from '../domain/summon.ts'
import {weights,tones,endings,voices} from '../domain/combatFx.ts'
import type {Creature,Card} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'
import {face} from '../summon/effects.ts'
import {playback} from '../summon/cardPlayback.ts'
import {silence,unlockImpact} from '../audio.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {combatPreview} from './combatPreview.ts'

const options={
  summon:{visual:summonNames,sound:summonNames,label:'Призыв',hint:'«Авто» подбирает звук к анимации. Стандартный призыв беззвучный.'},
  strikeFx:{visual:weights,sound:tones,label:'Атака',hint:'«Авто» учитывает материал цели. Звуки брони и щита сохраняются.'},
  deathFx:{visual:endings,sound:voices,label:'Гибель',hint:'Выбери анимацию для парного звука или назначь звук отдельно.'},
}
type Event=keyof typeof options
export function effectFields(art:CardArt,el:(id:string)=>HTMLElement,commit:(edit:Edit)=>void){
  const player=playback(art)
  const select=(id:string)=>el(id) as HTMLSelectElement
  const kind=select('fxEvent'),visual=select('summonVisual'),sound=select('summonSound')
  const canvas=el('summonPreview') as HTMLCanvasElement,c=canvas.getContext('2d')!
  const button=el('replaySummon')
  let current:Creature,event:Event='summon',frame=0,revision=0
  function stop(){
    revision++
    cancelAnimationFrame(frame)
    player.stop()
    silence()
    c.clearRect(0,0,640,480)
    button.textContent='▶　'+options[event].label
  }
  function choices(field:HTMLSelectElement,names:Record<string,string>,value?:string){
    field.replaceChildren(new Option(field===sound?'Авто':event==='summon'?'По умолчанию · A':'Как на арене',''))
    for(const [id,name] of Object.entries(names))field.add(new Option(event==='summon'?id+' · '+name:name,id))
    field.add(new Option(field===visual?'Без анимации':'Без звука','off'))
    field.value=value??''
  }
  kind.onchange=()=>show(current)
  visual.onchange=sound.onchange=()=>{
    const v=visual.value,s=sound.value
    commit({[event]:v||s?{...(v?{visual:v}:{}),...(s?{sound:s}:{})}:undefined})
  }
  function still(image:HTMLImageElement){
    c.save();c.translate(320,260);face(c,image,92,'#d6b574');c.restore()
  }
  function summon(card:Creature){
    const plan=summonPlan(card.profile?.summon),source=art.surfaceFor(card).source
    const pose={x:320,y:280,r:100}
    const a=arrival({card,pose},{card,id:-1,x:320,y:292,width:176,height:268,angle:0},plan.variant,plan.duration)
    return (before:number,now:number)=>{
      player.sound(a,now-before)
      a.elapsed=now
      if(plan.hidden||now>=a.duration)still(source.image)
      else player.draw(c,a,source)
      return now<a.duration
    }
  }
  button.onclick=async()=>{
    stop()
    const id=revision,card=current
    button.textContent='Загрузка…'
    try{
      if(event!=='summon')unlockImpact()
      const audio=event==='summon'&&summonPlan(card.profile?.summon).sound!=='off'?player.prepare():undefined
      await Promise.all([art.thumbnail(card.art).decode(),audio])
      if(id!==revision)return
      const render=event==='summon'?summon(card):combatPreview(c,art,card,event)
      button.textContent='↻　Повторить'
      let last=performance.now(),elapsed=0
      function paint(now:number){
        const before=elapsed
        elapsed+=Math.min(80,Math.max(0,now-last))
        last=now
        c.clearRect(0,0,640,480)
        if(render(before,elapsed))frame=requestAnimationFrame(paint)
        else if(event==='deathFx')button.textContent='↻　Повторить гибель'
      }
      frame=requestAnimationFrame(paint)
    }catch{if(id===revision)button.textContent='Ошибка · повторить'}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  function show(card:Card){
    const available=card.kind==='creature'
    el('summonControls').hidden=!available
    el('summonNotice').hidden=available
    if(!available){stop();return}
    current=card
    kind.options[0].disabled=!!card.token
    if(card.token&&kind.value==='summon')kind.value='strikeFx'
    event=kind.value as Event
    stop()
    const id=revision,config=options[event],fx=card.profile?.[event]
    choices(visual,config.visual,fx?.visual)
    choices(sound,config.sound,fx?.sound)
    el('fxHint').textContent=config.hint
    const image=art.thumbnail(card.art)
    image.decode().then(()=>{if(id===revision)still(image)}).catch(()=>{})
  }
  return {stop,show}
}
