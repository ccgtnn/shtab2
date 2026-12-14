import { aimAt, arrow, type Aim } from './scene/aim'
import { Application, Graphics, Sprite, Text } from 'pixi.js'
import { play, silence, unlock } from './audio'
import { tuning } from './tuning'
import { ImpactLayer } from './scene/impact'
import { Arena } from './animation/arena'
import { positions } from './scene/layout'
import { portrait } from './scene/token'

const field=document.querySelector<HTMLElement>('#field')!
const message=document.querySelector<HTMLElement>('#status')!
const size=document.querySelector<HTMLSelectElement>('#size')!
const speed=document.querySelector<HTMLSelectElement>('#speed')!
const pause=document.querySelector<HTMLButtonElement>('#pause')!
const sound=document.querySelector<HTMLButtonElement>('#sound')!
const params=tuning()
let enabled=true
async function start(){
  const app=new Application()
  const art=await Promise.all(['02','12','08','01','13','17','06'].map(async name=>{
    const img=new Image()
    img.src=import.meta.env.BASE_URL+'art/'+name+'.webp'
    await img.decode()
    return img
  }))
  await app.init({resizeTo:field,backgroundAlpha:0,autoDensity:true,
    resolution:Math.min(devicePixelRatio,2),antialias:true,autoStart:false})
  field.prepend(app.canvas)
  app.stage.sortableChildren=true
  const guide=new Graphics()
  let aim:Aim|undefined
  const marks=new Graphics()
  const effects=new ImpactLayer()
  const arena=new Arena(Number(size.value))
  let chosen=-1, pointer:number|undefined
  let units:Sprite[]=[],labels:Text[]=[]
  let points:ReturnType<typeof positions>=[]
  const friendly=(i:number)=>i<arena.count
  const makeTexture=(i:number)=>portrait(art[i%art.length],friendly(i),arena.shown[i])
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
    points=[...positions(w,h,arena.count,0),...positions(w,h,arena.count,1)]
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
    labels.forEach(l=>l.destroy())
    app.stage.addChild(marks,effects.trails)
    units=arena.shown.map((_,i)=>{
      const s=new Sprite(makeTexture(i))
      s.anchor.set(.5,152/320)
      return app.stage.addChild(s)
    })
    effects.light.zIndex=2
    app.stage.addChild(effects.light)
    labels=arena.shown.map((_,i)=>{
      const l=new Text({text:friendly(i)?'−1':'−2',style:{fontFamily:'Georgia',fontSize:34,
        fontWeight:'bold',fill:0xffebc0,stroke:{color:0x571629,width:5}}})
      l.zIndex=3
      l.anchor.set(.5)
      return app.stage.addChild(l)
    })
    guide.zIndex=4
    app.stage.addChild(guide)
    message.textContent='Выберите бойца или проведите им к цели'
    resize()
  }
  function render(){
    marks.clear()
    effects.clear()
    units.forEach((s,i)=>{
      const {x,y,r}=points[i]
      s.position.set(x,y-r*.05)
      s.zIndex=friendly(i)&&arena.busy(i)?1:0
      s.rotation=0
      s.scale.set(r/160)
      s.alpha=arena.spent.has(i)&&!arena.busy(i) ? .56 : 1
      s.visible=arena.shown[i]>0
      labels[i].visible=false
      if(chosen===i || chosen>=0&&!friendly(i)&&arena.ready(i)){
        marks.circle(x,y,r*.98).stroke({width:3,color:friendly(i)?0xffdb75:0xff8179})
      }
    })
    for(const hit of arena.tracks){
      effects.draw(hit,points,units,labels,!arena.shown[hit.to])
    }
    const limit=Math.max(1,Math.hypot(effects.x,effects.y)/6)
    app.stage.position.set(effects.x/limit,effects.y/limit)
    guide.clear()
    message.hidden=arena.tracks.some(t=>t.elapsed<t.times.release)
    if(chosen>=0 && aim){
      const {id:i,cursor}=aim
      const active=i>=arena.count && arena.ready(i)
      const end=active?points[i]:cursor
      const shape=arrow(points[chosen],end)
      const color=active?0xff5535:0xffb443
      if(active){
        const {x,y,r}=points[i]
        guide.circle(x,y,r+2).stroke({width:4,color})
      }
      if(shape){
        message.hidden=true
        const {start,tip,left,right,base}=shape
        for(const [width,tint] of [[11,0x3c1421],[7,color],[2,0xffedb5]]){
          guide.moveTo(start.x,start.y).lineTo(base.x,base.y).stroke({width,color:tint,cap:'round'})
        }
        guide.poly([tip,left,base,right]).fill(color).stroke({color:0xffe8a6,width:2,join:'round'})
      }
    }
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
    return aimAt(aim,screen,local(e),targetAt,e.pointerType==='mouse'?1:4)
  }
  field.onpointermove=e=>{
    if(arena.paused||chosen<0||!(pointer===e.pointerId || (pointer===undefined&&e.pointerType==='mouse')))return
    aim=sample(e)
    render()
  }
  field.onpointerleave=()=>{if(pointer===undefined){aim=undefined;render()}}
  field.onpointerdown=e=>{
    if(arena.paused||pointer!==undefined)return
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
    if(arena.attack(chosen,i,params())){
      chosen=-1
      message.textContent=arena.spent.size===arena.count?'Серия завершена · Нажмите «Сброс»':'Выберите следующего бойца'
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
    if(arena.paused)silence()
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
  size.onchange=reset
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=reset
  reset()
  new ResizeObserver(resize).observe(field)
  app.ticker.add(ticker=>{
    if(arena.paused||document.hidden||!arena.tracks.length)return
    const dt=ticker.deltaMS*Number(speed.value)
    const contacts=arena.advance(dt,track=>{if(enabled)play(track,false)})
    for(const contact of contacts){
      if(enabled)play(contact,true)
      for(const i of [contact.from,contact.to]){
        units[i].texture.destroy(true)
        units[i].texture=makeTexture(i)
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
