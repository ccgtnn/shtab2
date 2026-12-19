import {PlayTrack} from '../animation/playFx.ts'
import {advancePlay,drawPlay} from '../scene/playFx.ts'
import {playFields} from './playFields.ts'
import {secretStep} from '../arena/secrets.ts'
import {arrival} from '../animation/summon.ts'
import {summonPlan} from '../animation/cardSummon.ts'
import {summonNames} from '../domain/summon.ts'
import {endings,voices} from '../domain/combatFx.ts'
import type {Creature,Card} from '../domain/cards.ts'
import type {Edit} from '../domain/edits.ts'
import {face} from '../summon/effects.ts'
import {playback} from '../summon/cardPlayback.ts'
import {silence,unlockImpact} from '../audio.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {unitLayer} from './cropping.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {combatPreview} from './combatPreview.ts'

const options={
  summon:{visual:summonNames,sound:summonNames,label:'Призыв',hint:'«Авто» подбирает звук к анимации. Стандартный призыв беззвучный.'},
  deathFx:{visual:endings,sound:voices,label:'Гибель',hint:'Выбери анимацию для парного звука или назначь звук отдельно.'},
}
type Event=keyof typeof options|'playFx'
export function effectFields(art:CardArt,el:(id:string)=>HTMLElement,commit:(edit:Edit)=>void){
  const player=playback(art)
  const select=(id:string)=>el(id) as HTMLSelectElement
  const kind=select('fxEvent'),visual=select('summonVisual'),sound=select('summonSound')
  const canvas=el('summonPreview') as HTMLCanvasElement,c=canvas.getContext('2d')!
  const button=el('replaySummon') as HTMLButtonElement
  const fields=playFields(el('playFields'),commit)
  let current:Card,event:Event='summon',frame=0,revision=0
  function stop(){
    revision++
    cancelAnimationFrame(frame)
    player.stop()
    silence()
    c.clearRect(0,0,640,480)
    button.textContent='▶　'+(event==='playFx'?'Розыгрыш':options[event].label)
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
  function stillAt(p:{x:number,y:number,r:number},image:HTMLImageElement){
    c.save();c.translate(p.x,p.y);face(c,image,p.r,'#d6b574');c.restore()
  }
  function still(image:HTMLImageElement){
    stillAt({x:320,y:260,r:92},image)
  }
  function summon(card:Creature){
    const plan=summonPlan(card.profile?.summon),source=art.surfaceFor(card).source
    const pose={x:320,y:280,r:100}
    const portrait=plan.variant==='G'?unitLayer(art,card,layerCache(),1):undefined
    const a=arrival({card,pose},{card,id:-1,x:320,y:292,width:176,height:268,angle:0},plan.variant,plan.duration)
    return (before:number,now:number)=>{
      player.sound(a,now-before)
      a.elapsed=now
      if(portrait){
        a.elapsed=Math.min(now,a.duration)
        player.draw(c,a,source,()=>portrait(c,now/1000))
      }else if(plan.hidden||now>=a.duration)still(source.image)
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
      const audio=event==='summon'&&card.kind==='creature'&&summonPlan(card.profile?.summon).sound!=='off'?player.prepare():undefined
      await Promise.all([art.thumbnail(card.art).decode(),audio])
      if(id!==revision)return
      const track=new PlayTrack(card.profile?.playFx??[])
      const layer=event==='playFx'&&card.kind==='creature'&&card.profile?.playFx?.some(s=>s.motion==='drop')
        ?unitLayer(art,card,layerCache(),1):undefined
      let rest:'hero'|'enemy'|'unit'|'target'='hero'
      const render=event==='playFx'?(before:number,now:number)=>{
        const image=art.thumbnail(card.art)
        const directed=card.profile?.playFx?.some(s=>(s.from??'hero')!=='hero'||(s.to??'hero')!=='hero')
        const hero=directed?{x:320,y:370,r:53}:{x:320,y:260,r:92}
        const places={hero,enemy:{x:320,y:112,r:46},unit:{x:167,y:257,r:48},target:{x:474,y:210,r:48}}
        if(directed){
          for(const point of Object.values(places)){
            c.beginPath();c.arc(point.x,point.y,point.r,0,Math.PI*2)
            c.strokeStyle='#adbfdf88';c.lineWidth=2;c.stroke()
          }
        }
        const phase=advancePlay(track,now-before)
        if(phase?.step.motion==='drop')rest=phase.step.to??'hero'
        else if(layer){
          const point=places[rest]
          c.save();c.translate(point.x,point.y);c.scale(point.r/173,point.r/173)
          layer(c,now/1000);c.restore()
        }else stillAt(hero,image)
        return drawPlay(c,phase,places,image,layer?()=>layer(c,now/1000):undefined)
      }:card.kind!=='creature'?undefined:event==='summon'?summon(card):combatPreview(c,art,card)
      if(!render)return
      button.textContent='↻　Повторить'
      let last=performance.now(),elapsed=0
      function paint(now:number){
        const before=elapsed
        elapsed+=Math.min(80,Math.max(0,now-last))
        last=now
        c.clearRect(0,0,640,480)
        if(render!(before,elapsed))frame=requestAnimationFrame(paint)
        else if(event==='deathFx')button.textContent='↻　Повторить гибель'
      }
      frame=requestAnimationFrame(paint)
    }catch{if(id===revision)button.textContent='Ошибка · повторить'}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  function show(card:Card){
    current=card
    const creature=card.kind==='creature'
    const secret=!!secretStep(card)
    el('summonControls').hidden=secret
    el('summonNotice').hidden=!secret
    if(secret){stop();return}
    kind.options[0].disabled=!creature||!!card.token
    kind.options[1].disabled=!creature
    kind.options[2].disabled=!!card.token
    if(kind.selectedOptions[0]?.disabled)kind.value=creature?'deathFx':'playFx'
    event=kind.value as Event
    stop()
    const id=revision
    visual.parentElement!.hidden=sound.parentElement!.hidden=event==='playFx'
    el('playFields').hidden=event!=='playFx'
    button.disabled=false
    if(event==='playFx'){
      const steps=card.profile?.playFx??[]
      fields(steps)
      button.disabled=!steps.length
      el('fxHint').textContent='До 4 шагов. Для полёта выбери разные точки. Если цели или существа нет, используется свой герой.'
    }else if(card.kind==='creature'){
      const config=options[event],fx=card.profile?.[event]
      choices(visual,config.visual,fx?.visual)
      choices(sound,config.sound,fx?.sound)
      el('fxHint').textContent=config.hint
    }
    const image=art.thumbnail(card.art)
    image.decode().then(()=>{if(id===revision)still(image)}).catch(()=>{})
  }
  return {stop,show}
}
