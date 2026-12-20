import {creatureControls,creaturePreview} from './creatureFx.ts'
import {exitNames,validCardExit} from '../domain/cardExit.ts'
import {fxPreferences} from './fxPreferences.ts'
import {flightFrame} from '../scene/deckFlight.ts'
import {back} from '../shared/cardBack.ts'
import {exitDuration,exitMs,nextElapsed,holdTime} from '../animation/cardExit.ts'
import {drawExit} from '../scene/cardExit.ts'
import {entrancePlan} from '../animation/cardSummon.ts'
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
const events={release:'Розыгрыш',summon:'Призыв из руки',deck:'Призыв из колоды',placement:'При размещении',reactionFx:'Получение урона',playFx:'Цепочка розыгрыша',deathFx:'Гибель'}
type Event=keyof typeof events
export function effectFields(art:CardArt,el:(id:string)=>HTMLElement,commit:(edit:Edit)=>void){
  const player=playback(art)
  const select=(id:string)=>el(id) as HTMLSelectElement
  const kind=select('fxEvent'),visual=select('summonVisual'),sound=select('summonSound')
  const exit=select('cardExit')
  let original:Card
  const prefs=fxPreferences(el,commit,()=>show(original))
  exit.onchange=()=>prefs.change({cardExit:validCardExit(exit.value)?exit.value:undefined})
  const canvas=el('summonPreview') as HTMLCanvasElement,c=canvas.getContext('2d')!
  const button=el('replaySummon') as HTMLButtonElement
  const fields=playFields(el('playFields'),prefs.change)
  let current:Card,event:Event='release',frame=0,revision=0
  function stop(){
    revision++
    cancelAnimationFrame(frame)
    player.stop()
    silence()
    c.clearRect(0,0,640,480)
    button.textContent='▶　'+(event==='release'?'Показать розыгрыш':event==='playFx'?'Показать цепочку':events[event])
  }
  function choices(field:HTMLSelectElement,names:Record<string,string>,value?:string,inherited?:string){
    const fallback=field===sound?'Авто':event==='summon'?names.A:names[art.style.unit.deathStyle]
    const title=inherited==='off'?'Выкл.':names[inherited??'']??fallback
    field.replaceChildren(new Option((prefs.shared?'Стандарт':'Общее')+' · '+title,''))
    for(const [id,name] of Object.entries(names))field.add(new Option(event==='summon'?id+' · '+name:name,id))
    field.add(new Option(field===visual?'Без анимации':'Без звука','off'))
    field.value=value??''
  }
  let extra=false
  kind.onchange=()=>{extra=false;show(original)}
  el('extraFx').onclick=()=>{extra=!extra;show(original)}
  visual.onchange=sound.onchange=()=>{
    const v=visual.value,s=sound.value
    prefs.change({[event]:v||s?{...(v?{visual:v}:{}),...(s?{sound:s}:{})}:undefined})
  }
  function stillAt(p:{x:number,y:number,r:number},image:HTMLImageElement){
    c.save();c.translate(p.x,p.y);face(c,image,p.r,'#d6b574');c.restore()
  }
  function still(image:HTMLImageElement){
    stillAt({x:320,y:260,r:92},image)
  }
  function summon(card:Creature){
    const plan=entrancePlan(card),source=art.surfaceFor(card).source
    const pose={x:320,y:280,r:100}
    const portrait=plan.variant==='G'||plan.hidden?unitLayer(art,card,layerCache(),1):undefined
    const a=arrival({card,pose},{card,id:-1,x:320,y:292,width:176,height:268,angle:0},plan.variant,plan.duration)
    return (before:number,now:number)=>{
      player.sound(a,now-before)
      a.elapsed=nextElapsed(a,now-before)
      if(plan.hidden&&portrait&&(!card.profile?.cardExit||card.profile.cardExit==='off'||a.elapsed>=exitDuration(plan.variant,plan.duration))){
        c.save();c.translate(pose.x,pose.y);c.scale(pose.r/173,pose.r/173)
        portrait(c,now/1000);c.restore()
      }else if(portrait){
        a.elapsed=Math.min(a.elapsed,a.duration)
        player.draw(c,a,source,()=>portrait(c,now/1000))
      }else if(a.elapsed>=a.duration)still(source.image)
      else player.draw(c,a,source)
      return a.elapsed<a.duration
    }
  }
  function release(card:Card){
    const source=art.surfaceFor(card).source
    const enter=card.kind==='creature'?summon(card):undefined
    const mode=card.profile?.cardExit??(card.kind==='weapon'?'fold':'embers')
    const lift=card.profile?.motion?.liftMs??360,hold=holdTime(card),duration=card.profile?.motion?.leaveMs??exitMs
    return (before:number,now:number)=>{
      if(now<lift){
        const k=1-(1-now/lift)**3,w=115+61*k,h=w*1.52
        c.drawImage(source.full,320-w/2,452-160*k-h/2,w,h)
        return true
      }
      if(now<lift+hold){
        c.drawImage(source.full,232,158,176,268)
        return true
      }
      const elapsed=now-lift-hold
      if(enter)return enter(Math.max(0,before-lift-hold),elapsed)
      drawExit(c,mode,{x:320,y:292,width:176,height:268},{x:320,y:185},elapsed/duration,source.full)
      return elapsed<duration
    }
  }
  function deckPreview(card:Creature){
    const layer=unitLayer(art,card,layerCache(),1),source=art.surfaceFor(card).source
    const motion=card.profile?.motion
    const burn=(el('previewBurn') as HTMLInputElement).checked
    return (_before:number,now:number)=>{
      const t=motion?.deckMode==='off'&&!burn?1:Math.min(1,now/(motion?.deckMs??950))
      c.save();c.translate(565,375);back(c,92,130);c.restore()
      if(t<1||!burn)flightFrame(c,{x:565,y:375,r:46},burn?undefined:{x:253,y:253,r:100},640,false,motion?.deckMode,t,()=>layer(c,now/1000),()=>source.full)
      return t<1
    }
  }
  button.onclick=async()=>{
    stop()
    const id=revision,card=current
    button.textContent='Загрузка…'
    try{
      if(event!=='summon')unlockImpact()
      const audio=(event==='summon'||event==='release')&&card.kind==='creature'&&summonPlan(card.profile?.summon).sound!=='off'?player.prepare():undefined
      await Promise.all([art.thumbnail(card.art).decode(),audio])
      if(id!==revision)return
      const track=new PlayTrack(card.profile?.playFx??[])
      const layer=event==='playFx'&&card.kind==='creature'&&card.profile?.playFx?.some(s=>s.motion==='drop')
        ?unitLayer(art,card,layerCache(),1):undefined
      let rest:'hero'|'enemy'|'unit'|'target'='hero'
      const render=event==='deck'&&card.kind==='creature'?deckPreview(card):event==='release'?release(card):event==='playFx'?(before:number,now:number)=>{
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
      }:card.kind!=='creature'?undefined:event==='summon'?summon(card):
        event==='placement'||event==='reactionFx'?creaturePreview(c,art,card,event):combatPreview(c,art,card)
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
    original=card
    const creature=card.kind==='creature'
    const secret=!!secretStep(card)
    el('summonControls').hidden=secret
    el('summonNotice').hidden=!secret
    if(secret){stop();return}
    const previous=kind.value
    kind.replaceChildren()
    for(const [id,title] of Object.entries(events)){
      if(id==='playFx')continue
      if(!creature&&id!=='release')continue
      if(card.token&&id!=='deathFx'&&id!=='reactionFx')continue
      kind.add(new Option(title,id))
    }
    if(Array.from(kind.options).some(o=>o.value===previous))kind.value=previous
    if(kind.value!=='release')extra=false
    event=extra?'playFx':kind.value as Event
    el('extraFx').hidden=kind.value!=='release'
    el('extraFx').textContent=extra?'‹ К уходу карты':'Дополнительная цепочка розыгрыша'
    current=prefs.show(card,event)
    stop()
    const id=revision
    visual.parentElement!.hidden=sound.parentElement!.hidden=event!=='summon'&&event!=='deathFx'
    el('exitRow').hidden=event!=='release'
    el('fxExplanation').textContent={
      release:'Как карта исчезает из руки, когда ты отпускаешь её на поле.',
      deck:'Существо выходит из колоды в правый край ряда. В полном ряду карта сгорит.',
      summon:'Как отряд появляется в выбранном месте на столе.',
      playFx:'Дополнительные эффекты на герое, отряде или выбранной цели.',
      placement:'Эффект вокруг отряда при срабатывании способности размещения.',
      reactionFx:'Реакция выжившего отряда на удар, ответный удар или попадание заклинания.',
      deathFx:'Что происходит с отрядом при гибели.'
    }[event]
    el('playFields').hidden=event!=='playFx'
    button.disabled=false
    if(event==='release'){
      const auto=creature?'Вместе с призывом':card.kind==='weapon'?'Сжатие':'Искры'
      const common=prefs.shared?undefined:prefs.defaults.cardExit
      exit.replaceChildren(new Option((prefs.shared?'Стандарт':'Общее')+' · '+(common?exitNames[common]:auto),''))
      for(const [value,title] of Object.entries(exitNames))exit.add(new Option(title,value))
      exit.value=prefs.raw.cardExit??''
      el('fxHint').textContent=creature?'В просмотре видно и появление отряда. Его анимацию и звук меняй в «Призыве из руки».':'Анимацию действия настраивай во вкладке «Способности».'
    }else if((event==='placement'||event==='reactionFx')&&current.kind==='creature'){
      creatureControls(el('fxTiming'),art,current,event,prefs)
      el('fxHint').textContent=event==='placement'?'Сам эффект не даёт боевой клич. Звук настраивается у действия.':
        'Выбор удара или изменение ползунка включает реакцию. Материал и броня определяют звук в бою.'
    }else if(event==='deck'){
      el('fxHint').textContent='Для самой способности выбери «Из своей колоды» в источнике существа.'
    }else if(event==='playFx'){
      const steps=current.profile?.playFx??[]
      fields(steps)
      button.disabled=!steps.length
      el('fxHint').textContent='До 4 шагов. Для полёта выбери разные точки. Если цели или существа нет, используется свой герой.'
    }else if(card.kind==='creature'&&(event==='deathFx'||event==='summon')){
      const config=options[event],fx=prefs.raw[event],common=prefs.shared?undefined:prefs.defaults[event]
      choices(visual,config.visual,fx?.visual,common?.visual)
      choices(sound,config.sound,fx?.sound,common?.sound)
      el('fxHint').textContent=config.hint
    }
    const image=art.thumbnail(card.art)
    image.decode().then(()=>{
      if(id!==revision)return
      if(event==='release')c.drawImage(art.surfaceFor(card).source.full,202,61,236,358)
      else if((event==='placement'||event==='reactionFx')&&current.kind==='creature'){
        creaturePreview(c,art,current,event)(0,-1)
      }else still(image)
    }).catch(()=>{})
  }
  return {stop,show}
}
