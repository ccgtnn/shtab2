import {variants} from './animation/summon'
import {loadFrames} from './workshop/render'
import {Mana} from './scene/handEffects'
import {layoutPanel} from './layoutPanel'
import {handPanel} from './handPanel'
import { aimAt, type Aim } from './scene/aim'
import { Application, Sprite, Text } from 'pixi.js'
import {frostAudio} from './frost/audio'
import {iceLayer} from './scene/ice'
import {defaults as heroDefaults} from './heroes/settings'
import {FireLayer} from './scene/fire'
import {fireArt} from './scene/fireArt'
import {ThunderLayer} from './scene/thunder'
import {cloudArt} from './scene/cloudArt'
import {lightningArt} from './scene/lightningArt'
import type {BoltVoice} from './stormMixer'
import {soundPanel} from './soundPanel'
import { fireAudio, prepareFire, mixer, playDeath, play, silence, unlock } from './audio'
import {magicPanel} from './magicPanel'
import {chainPanel} from './chainPanel'
import {wounded,type Scenario} from './animation/chains'
import { Guide } from './scene/guide'
import { tuning } from './tuning'
import { ImpactLayer } from './scene/impact'
import { Arena, type Demo } from './animation/arena'
import { creatures, materials, type Material } from './animation/material'
import { Timeline, retainAim } from './animation/timeline'
import { DeathLayer } from './scene/death'
import { Badges, portrait } from './scene/token'

const field=document.querySelector<HTMLElement>('#field')!
const message=document.querySelector<HTMLElement>('#status')!
const size=document.querySelector<HTMLSelectElement>('#size')!
const speed=document.querySelector<HTMLSelectElement>('#speed')!
const pause=document.querySelector<HTMLButtonElement>('#pause')!
const sound=document.querySelector<HTMLButtonElement>('#sound')!
const {params,style,death,routeOptions}=tuning()
const round=document.querySelector<HTMLButtonElement>('#round')!
const material=document.querySelector<HTMLSelectElement>('#material')!
for(const [id,name] of Object.entries(materials))material.add(new Option(name,id))
let enabled=true
async function start(){
  const app=new Application()
  const resources=Promise.all([lightningArt(import.meta.env.BASE_URL),fireArt(import.meta.env.BASE_URL)])
  async function loadArt(file:string){
    const img=new Image()
    img.src=import.meta.env.BASE_URL+'art/'+file
    await img.decode()
    return img
  }
  const [frames,art]=await Promise.all([
    loadFrames(loadArt),
    Promise.all([...creatures.map(c=>c.art),'irga','serafina'].map(name=>loadArt(name+'.webp'))),
  ])
  await app.init({resizeTo:field,backgroundAlpha:0,autoDensity:true,
    resolution:Math.min(devicePixelRatio,2),antialias:true,autoStart:false})
  field.prepend(app.canvas)
  app.stage.sortableChildren=true
  const [textures,flame]=await resources
  const smoke=cloudArt()
  const fire=flame?new FireLayer(flame,smoke):undefined
  const thunder=textures?new ThunderLayer(textures,smoke):undefined
  const ice=iceLayer(field,heroDefaults)
  const guide=new Guide()
  let aim:Aim|undefined
  const effects=new ImpactLayer()
  const arena=new Arena(Number(size.value))
  let visualSeed=52
  let chosen=-1, pointer:number|undefined
  let units:Sprite[]=[],badges:Badges[]=[],labels:Text[]=[]
  const timeline=new Timeline(arena,death,crypto.getRandomValues(new Uint32Array(1))[0])
  soundPanel(()=>enabled,()=>arena.paused)
  const stopFrost=frostAudio(timeline.frost,timeline.ice,()=>enabled,()=>Number(speed.value))
  timeline.magic.onCue=cue=>{if(enabled&&!document.hidden)mixer.cue(cue)}
  timeline.fire.rushAt=kind=>fireAudio.rushAt(kind)
  timeline.fire.onCue=(shot,event)=>{
    if(event==='cancel'||(enabled&&!document.hidden))fireAudio.cue(shot,event,Number(speed.value))
  }
  const remnants=new DeathLayer()
  remnants.zIndex=1.2
  const override=()=>(material.value||undefined) as Material|undefined
  const friendly=(i:number)=>arena.friendly(i)
  function makeTexture(i:number){
    const card=arena.card(i)
    if(card)return portrait(art[creatures.findIndex(c=>c.art===card.art)],true)
    const hero=arena.hero(i)
    const index=hero?creatures.length+i-arena.enemyHero:i%creatures.length
    return portrait(art[index],friendly(i)||i===arena.ownHero)
  }
  const images=new Map<string,HTMLCanvasElement|HTMLImageElement>()
  creatures.forEach(({art:name},i)=>images.set(name,art[i]))
  for(const [key,texture] of Object.entries({core:flame?.core,rock:flame?.rock,orb:textures?.orb,flash:textures?.flash})){
    if(texture)images.set(key,texture.source.resource)
  }
  const mana=new Mana()
  mana.zIndex=2
  // Rotate the available demonstrations without assigning abilities to cards.
  const demos=flame&&textures?variants:variants.slice(0,5)
  let variant=0
  timeline.summon.variantFor=()=>demos[variant++%demos.length]
  const hand=handPanel(field,timeline,images,frames,resize,render,{
    local,
    fx:{
      core:flame?.core.source.resource,burst:flame?.burst.source.resource,trail:flame?.trail.source.resource,
      orb:textures?.orb.source.resource,flash:textures?.flash.source.resource,
      streak:textures?.streak.source.resource,ring:textures?.ring.source.resource,
    },
    warm:kind=>enabled?(kind==='fireball'||kind==='meteor'?prepareFire():unlock()):undefined,
    target:e=>targetAt(local(e)),
    available:(kind,to)=>kind!=='chain'&&timeline.canCast(kind,to),
    launch:(kind,to)=>kind!=='chain'&&timeline.startSpell(kind,to,1,params(),override()),
    begin(){
      chosen=-1
      aim=undefined
      guide.reset()
      message.textContent='Выберите бойца'
    },
  })
  const layout=layoutPanel(settings=>{
    timeline.setLayout({...settings,baseHeight:hand.baseHeight})
    render()
  })
  function resize(){
    const w=field.clientWidth,h=field.clientHeight
    app.renderer.resize(w,h)
    const height=hand.layout()
    timeline.resize(w,height,hand.portrait(),{...layout(),baseHeight:hand.baseHeight})
    render()
  }
  function ready(launch:()=>void,burning=false){
    if(!enabled)return launch()
    unlock()
    mixer.beforeCast(launch,burning?prepareFire():undefined)
  }
  const voice=document.querySelector<HTMLSelectElement>('#bolt-voice')!
  voice.onchange=()=>{mixer.boltVoice=voice.value as BoltVoice}
  const panel=chainPanel(mode=>{
    if(mode==='lightning')ready(()=>reset(undefined,mode))
    else reset(undefined,mode)
  },!!thunder)
  panel.debug.onchange=()=>panel.update(arena,timeline)
  const magic=magicPanel(arena,timeline,!!thunder,(demo,wound)=>{
    if(enabled)unlock()
    pointer=undefined
    aim=undefined
    chosen=-1
    guide.reset()
    if(demo){size.value='7';reset(undefined,undefined,wound?wounded('wave'):[])}
  },()=>{
    chosen=arena.ownHero
    message.textContent='Выберите цель заклинания'
    render()
  },ok=>{
    chosen=-1
    message.textContent=ok?'Выберите бойца':'Цель недоступна · Проверьте паузу и выбор цели'
    render()
  },()=>({params:params(),material:override(),interval:panel.interval()}),ready,()=>{if(enabled)void prepareFire()},!!fire,
    ()=>mixer.mix.keys.map(k=>mixer.levels.get(k)??0))
  const arrow=()=>hand.aiming||chosen===arena.ownHero?magic.arrow(style,hand.aiming?.kind):style
  function reset(demo?:Demo,scenario?:Scenario,injured:number[]=[]){
    pointer=undefined
    aim=undefined
    chosen=-1
    hand.interrupt()
    stopFrost()
    silence()
    pause.textContent='Пауза'
    if(scenario){
      if(enabled)unlock()
      size.value='7'
      arena.reset(7,wounded(scenario))
    }else if(demo){
      if(enabled)unlock()
      arena.demo(demo,params(),override())
      size.value=String(arena.count)
    }else arena.reset(Number(size.value),injured)
    timeline.reset(field.clientWidth,hand.layout(),visualSeed++,hand.portrait())
    for(const hit of arena.tracks)timeline.launch(hit,routeOptions())
    if(scenario)timeline.chains.start(scenario,panel.interval(),params(),override(),panel.power())
    effects.chain.reset()
    remnants.sync([],units)
    app.stage.removeChildren()
    app.stage.addChild(hand.layer,mana)
    units.forEach(u=>u.destroy({texture:true,textureSource:true}))
    badges.forEach(b=>b.destroy({children:true}))
    labels.forEach(l=>l.destroy())
    guide.reset()
    app.stage.addChild(guide.rings,guide.contour.graphics,guide.shaft,effects.trails,remnants)
    units=[]
    labels=[]
    badges=[]
    app.stage.addChild(guide.head)
    effects.light.zIndex=2
    effects.chain.zIndex=2.5
    app.stage.addChild(effects.light,effects.chain)
    if(fire)app.stage.addChild(fire)
    if(thunder)app.stage.addChild(thunder.shade,thunder.sky,thunder)
    message.textContent='Выберите бойца или проведите им к цели'
    resize()
  }
  function addUnit(i:number){
    const s=new Sprite(makeTexture(i))
    s.anchor.set(.5,152/320)
    units.push(app.stage.addChild(s))
    badges.push(app.stage.addChild(new Badges(arena.power(i),arena.shown[i],arena.baseHP[i],arena.hero(i))))
    const l=new Text({text:'',style:{fontFamily:'Georgia',fontSize:34,
      fontWeight:'bold',fill:0xffebc0,stroke:{color:0x571629,width:5}}})
    l.zIndex=3
    l.anchor.set(.5)
    labels.push(app.stage.addChild(l))
  }
  function render(){
    while(units.length<arena.shown.length)addUnit(units.length)
    const battleHeight=timeline.height
    const points=timeline.points
    effects.clear()
    units.forEach((s,i)=>{
      const {x,y,r}=points[i]
      // Only the attack owns the pose until release, including its return.
      const busy=arena.busy(i)
      if(!busy)s.position.set(x,y-r*.05)
      s.zIndex=friendly(i)&&busy?1:.2
      s.rotation=0
      s.scale.set(r/160)
      s.alpha=1
      s.tint=timeline.tint(i)
      s.visible=arena.shown[i]>0&&i!==timeline.summon.arriving
      labels[i].visible=false
    })
    for(const hit of arena.tracks){
      if(!hit.pulse){
        labels[hit.to].text='−'+arena.power(hit.from)
        labels[hit.from].text='−'+hit.counter
      }
      effects.draw(hit,timeline,units,labels,hit.to===arena.enemyHero&&!arena.shown[hit.to])
    }
    const storm=thunder?.draw(timeline,arena,units,app.screen.width,battleHeight)
    const burning=fire?.draw(timeline.fire.shots,arena,points,units,app.screen.width,battleHeight)
    if(burning&&!timeline.fire.shots.some(s=>s.to===arena.enemyHero))units[arena.enemyHero].zIndex=2.25
    effects.chain.mark(arena,units)
    panel.update(arena,timeline)
    remnants.sync(timeline.deaths,units)
    badges.forEach((b,i)=>{
      const unit=units[i]
      b.position.copyFrom(unit.position)
      b.scale.copyFrom(unit.scale)
      b.setHealth(arena.shown[i],arena.baseHP[i])
      b.setSize(timeline.badgeScale(arena.hero(i)))
      b.rotation=unit.rotation
      b.alpha=unit.alpha
      b.visible=unit.visible
      b.zIndex=storm||burning?2.3:guide.statsDepth(unit.zIndex,style.layer)
    })
    const limit=Math.max(1,Math.hypot(effects.x,effects.y)/6)
    app.stage.position.set(effects.x/limit,effects.y/limit)
    const drag=hand.aiming
    const origin=drag?arena.ownHero:chosen
    // Re-sample the live formation even when the finger hasn't moved.
    const cursor=drag?aimAt(undefined,{x:drag.event.clientX,y:drag.event.clientY},
      local(drag.event),targetAt,0,points,origin):aim
    const aiming=guide.draw(points,origin,cursor,i=>drag?drag.kind!=='chain'&&timeline.canCast(drag.kind,i):arena.canTarget(i),
      arrow(),app.screen.width,battleHeight)
    mana.draw(points[arena.ownHero],hand.mana,timeline.hand)
    const inspecting=hand.draw(app.stage.x,app.stage.y)
    round.hidden=timeline.summon.active||!!drag||inspecting||!arena.roundOver||arena.paused||timeline.fire.charging||timeline.magic.pending.length>0||timeline.chains.active
    if(arena.finished)message.textContent='Серия завершена · Нажмите «Сброс»'
    message.hidden=!!timeline.frost.cast||!!timeline.ice.shot||timeline.summon.active||!!drag||inspecting||!round.hidden||aiming||timeline.fire.charging||timeline.magic.pending.length>0||timeline.chains.active||arena.tracks.some(t=>t.elapsed<t.times.release)
    ice(timeline.frost.cast??timeline.ice.shot,points,app.screen.width,app.screen.height,app.stage.x,app.stage.y)
    app.render()
  }

  function local(e:PointerEvent){
    const box=field.getBoundingClientRect()
    return {x:e.clientX-box.left-app.stage.x,y:e.clientY-box.top-app.stage.y}
  }
  function targetAt(pos:{x:number,y:number}){
    return timeline.targetAt(pos)
  }
  function sample(e:PointerEvent){
    const screen={x:e.clientX,y:e.clientY}
    return aimAt(aim,screen,local(e),targetAt,e.pointerType==='mouse'?1:4,timeline.points,chosen)
  }
  field.onpointermove=e=>{
    if(arena.paused||chosen<0||!(pointer===e.pointerId || (pointer===undefined&&e.pointerType==='mouse')))return
    const next=sample(e)
    if(aim===next)return
    aim=next
    render()
  }
  field.onpointerleave=()=>{if(pointer===undefined){aim=undefined;render()}}
  field.onpointerdown=e=>{
    if(e.button!==0||timeline.summon.drag||hand.aiming||arena.paused||arena.closed||pointer!==undefined||e.clientY-field.getBoundingClientRect().top>=timeline.height)return
    if(enabled)unlock()
    const next=sample(e)
    const i=next.id
    if(i<0){chosen=-1;aim=undefined;message.textContent='Выберите бойца';render();return}
    if(friendly(i)){
      if(!arena.ready(i))return
      chosen=i
      message.textContent='Выберите противника'
    }
    aim=next
    pointer=e.pointerId
    field.setPointerCapture(pointer)
    render()
  }
  field.onpointerup=e=>{
    if(pointer!==e.pointerId)return
    pointer=undefined
    const id=sample(e).id
    const i=arena.shown[id]>0?id:-1
    aim=undefined
    if(arena.paused||chosen<0||i<0||friendly(i)){
      if(i<0){chosen=-1;message.textContent='Выберите бойца'}
      render()
      return
    }
    if(chosen===arena.ownHero){
      if(i===chosen)render()
      else magic.cast(i)
      return
    }
    if(arena.attack(chosen,i,params(),override())){
      timeline.launch(arena.tracks.at(-1)!,routeOptions(),guide.snapshot(chosen,i))
      chosen=-1
      message.textContent='Выберите следующего бойца'
    }else message.textContent='Цель занята · Выберите другую'
    render()
  }
  field.onpointercancel=e=>{
    if(pointer!==e.pointerId)return
    pointer=undefined
    aim=undefined
    chosen=-1
    message.textContent='Выберите бойца'
    render()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){hand.interrupt();stopFrost();silence()}})
  pause.onclick=()=>{
    arena.paused=!arena.paused
    if(arena.paused){
      hand.interrupt()
      stopFrost()
      silence()
      guide.reset()
      if(chosen>=0)message.textContent='Выберите бойца'
      chosen=-1
    }
    pointer=undefined
    aim=undefined
    render()
    pause.textContent=arena.paused?'Продолжить':'Пауза'
  }
  sound.onclick=()=>{
    enabled=!enabled
    sound.setAttribute('aria-pressed',String(enabled))
    sound.textContent=enabled?'Звук ✓':'Тихо'
    if(enabled)unlock()
    else{stopFrost();silence()}
  }
  round.onclick=()=>{
    arena.nextRound()
    message.textContent='Выберите бойца'
    render()
  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-demo]')){
    button.onclick=()=>{
      document.querySelector<HTMLDetailsElement>('#tuning')!.open=false
      reset(button.dataset.demo as Demo)
    }
  }
  size.onchange=()=>reset()
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>reset()
  document.querySelector('#aim-settings')!.addEventListener('input',()=>render())
  document.querySelector('#aim-reset')!.addEventListener('click',()=>render())
  reset()
  new ResizeObserver(resize).observe(field)
  const accents=new Set<string>()
  app.ticker.add(ticker=>{
    if(arena.paused||document.hidden||(!timeline.active&&!guide.animating))return
    const dt=ticker.deltaMS*Number(speed.value)
    guide.advance(dt,arrow())
    accents.clear()
    timeline.advance(dt,track=>{if(enabled)play(track,false)},(d,accent)=>{
      const cue=d.kind+accent
      if(enabled&&!accents.has(cue))playDeath(d.kind,accent,d.duration/1000)
      accents.add(cue)
    },track=>{if(enabled)play(track,true)})
    if(aim && !retainAim(aim,arena.shown)){
      if(chosen===arena.ownHero)chosen=-1
      aim=undefined
      pointer=undefined
      guide.reset()
    }
    if(chosen>=0 && !arena.shown[chosen])chosen=-1
    render()
  })
  app.ticker.remove(app.render,app)
  app.start()
  magic.previewIce()
}
start().catch(error=>{
  console.error(error)
  message.textContent='Ошибка загрузки арены. Обновите страницу.'
})
