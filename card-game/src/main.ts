import { aimAt, type Aim } from './scene/aim'
import { Application, Sprite, Text } from 'pixi.js'
import { play, silence, unlock } from './audio'
import { Guide } from './scene/guide'
import { tuning } from './tuning'
import { ImpactLayer } from './scene/impact'
import { Arena } from './animation/arena'
import { creatures, materials, type Material } from './animation/material'
import { heroes, positions } from './scene/layout'
import { badgeSprite, portrait, stats } from './scene/token'

const field=document.querySelector<HTMLElement>('#field')!
const message=document.querySelector<HTMLElement>('#status')!
const size=document.querySelector<HTMLSelectElement>('#size')!
const speed=document.querySelector<HTMLSelectElement>('#speed')!
const pause=document.querySelector<HTMLButtonElement>('#pause')!
const sound=document.querySelector<HTMLButtonElement>('#sound')!
const {params,style}=tuning()
const round=document.querySelector<HTMLButtonElement>('#round')!
const material=document.querySelector<HTMLSelectElement>('#material')!
for(const [id,name] of Object.entries(materials))material.add(new Option(name,id))
let enabled=true
async function start(){
  const app=new Application()
  const art=await Promise.all([...creatures.map(c=>c.art),'irga','serafina'].map(async name=>{
    const img=new Image()
    img.src=import.meta.env.BASE_URL+'art/'+name+'.webp'
    await img.decode()
    return img
  }))
  await app.init({resizeTo:field,backgroundAlpha:0,autoDensity:true,
    resolution:Math.min(devicePixelRatio,2),antialias:true,autoStart:false})
  field.prepend(app.canvas)
  app.stage.sortableChildren=true
  const guide=new Guide()
  let aim:Aim|undefined
  const effects=new ImpactLayer()
  const arena=new Arena(Number(size.value))
  let chosen=-1, pointer:number|undefined
  let units:Sprite[]=[],badges:Sprite[]=[],labels:Text[]=[]
  let points:ReturnType<typeof positions>=[]
  const friendly=(i:number)=>i<arena.count
  function makeTexture(i:number){
    const hero=i>=arena.enemyHero
    const index=hero?creatures.length+i-arena.enemyHero:i%creatures.length
    return portrait(art[index],friendly(i)||i===arena.ownHero)
  }
  const numbers=(i:number)=>stats(friendly(i),arena.shown[i],i>=arena.enemyHero)
  function reflow(){
    for(const side of [0,1] as const){
      const ids=arena.row(side)
      const layout=positions(field.clientWidth,field.clientHeight,ids.length,side)
      ids.forEach((id,i)=>{points[id]=layout[i]})
    }
  }
  function resize(){
    const w=field.clientWidth,h=field.clientHeight
    app.renderer.resize(w,h)
    points=[...positions(w,h,arena.count,0),...positions(w,h,arena.count,1),...heroes(w,h)]
    if(!arena.tracks.length)reflow()
    render()
  }
  function reset(){
    pointer=undefined
    aim=undefined
    chosen=-1
    silence()
    pause.textContent='Пауза'
    arena.reset(Number(size.value))
    app.stage.removeChildren()
    units.forEach(u=>u.destroy({texture:true,textureSource:true}))
    badges.forEach(b=>b.destroy())
    labels.forEach(l=>l.destroy())
    guide.reset()
    app.stage.addChild(guide.rings,guide.contour.graphics,guide.shaft,effects.trails)
    units=arena.shown.map((_,i)=>{
      const s=new Sprite(makeTexture(i))
      s.anchor.set(.5,152/320)
      return app.stage.addChild(s)
    })
    badges=arena.shown.map((_,i)=>{
      return app.stage.addChild(badgeSprite(numbers(i)))
    })
    app.stage.addChild(guide.head)
    effects.light.zIndex=2
    app.stage.addChild(effects.light)
    labels=arena.shown.map((_,i)=>{
      const l=new Text({text:friendly(i)?'−1':'−2',style:{fontFamily:'Georgia',fontSize:34,
        fontWeight:'bold',fill:0xffebc0,stroke:{color:0x571629,width:5}}})
      l.zIndex=3
      l.anchor.set(.5)
      return app.stage.addChild(l)
    })
    message.textContent='Выберите бойца или проведите им к цели'
    resize()
  }
  function render(){
    effects.clear()
    units.forEach((s,i)=>{
      const {x,y,r}=points[i]
      s.position.set(x,y-r*.05)
      s.zIndex=friendly(i)&&arena.busy(i)?1:.2
      s.rotation=0
      s.scale.set(r/160)
      s.alpha=arena.spent.has(i)&&!arena.busy(i) ? .56 : 1
      s.visible=arena.shown[i]>0 || (friendly(i)&&arena.busy(i))
      labels[i].visible=false
    })
    for(const hit of arena.tracks){
      effects.draw(hit,points,units,labels,!arena.shown[hit.to])
    }
    badges.forEach((b,i)=>{
      const unit=units[i]
      b.position.copyFrom(unit.position)
      b.scale.copyFrom(unit.scale)
      b.rotation=unit.rotation
      b.alpha=unit.alpha
      b.visible=unit.visible
      b.zIndex=guide.statsDepth(unit.zIndex,style.layer)
    })
    const limit=Math.max(1,Math.hypot(effects.x,effects.y)/6)
    app.stage.position.set(effects.x/limit,effects.y/limit)
    const aiming=guide.draw(points,chosen,aim,i=>arena.canTarget(i),style,app.screen.width,app.screen.height)
    round.hidden=!arena.roundOver||arena.paused
    if(arena.finished)message.textContent='Серия завершена · Нажмите «Сброс»'
    message.hidden=!round.hidden||aiming||arena.tracks.some(t=>t.elapsed<t.times.release)
    app.render()
  }

  function local(e:PointerEvent){
    const box=field.getBoundingClientRect()
    return {x:e.clientX-box.left-app.stage.x,y:e.clientY-box.top-app.stage.y}
  }
  function targetAt(pos:{x:number,y:number}){
    return points.findIndex(({x,y,r},i)=>arena.shown[i]>0 &&
      Math.hypot(pos.x-x,pos.y-y)<=r)
  }
  function sample(e:PointerEvent){
    const screen={x:e.clientX,y:e.clientY}
    return aimAt(aim,screen,local(e),targetAt,e.pointerType==='mouse'?1:4,points,chosen)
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
    if(arena.paused||arena.finished||pointer!==undefined||!arena.canTarget(arena.enemyHero)&&arena.shown[arena.enemyHero]===2&&arena.busy(arena.enemyHero))return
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
    if(arena.attack(chosen,i,params(),(material.value||undefined) as Material|undefined)){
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
  pause.onclick=()=>{
    arena.paused=!arena.paused
    if(arena.paused){
      silence()
      guide.reset()
      if(chosen>=0)message.textContent='Выберите бойца'
      chosen=-1
    }
    pointer=undefined
    aim=undefined
    render()
    pause.textContent=arena.paused?'Дальше':'Пауза'
  }
  sound.onclick=()=>{
    enabled=!enabled
    sound.setAttribute('aria-pressed',String(enabled))
    sound.textContent=enabled?'Звук ✓':'Тихо'
    if(enabled)unlock()
    else silence()
  }
  round.onclick=()=>{
    arena.nextRound()
    message.textContent='Выберите бойца'
    render()
  }
  size.onchange=reset
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=reset
  document.querySelector('#aim-settings')!.addEventListener('input',()=>render())
  document.querySelector('#aim-reset')!.addEventListener('click',()=>render())
  reset()
  new ResizeObserver(resize).observe(field)
  app.ticker.add(ticker=>{
    if(arena.paused||document.hidden||(!arena.tracks.length&&!guide.animating))return
    const dt=ticker.deltaMS*Number(speed.value)
    guide.advance(dt,style)
    if(!arena.tracks.length){render();return}
    const contacts=arena.advance(dt,track=>{if(enabled)play(track,false)})
    for(const contact of contacts){
      if(enabled)play(contact,true)
      for(const i of contact.counter?[contact.from,contact.to]:[contact.to]){
        badges[i].texture=numbers(i)
      }
    }
    if(!arena.tracks.length)reflow()
    render()
  })
  app.ticker.remove(app.render,app)
  app.start()
}
start().catch(error=>{
  console.error(error)
  message.textContent='Ошибка загрузки арены. Обновите страницу.'
})
