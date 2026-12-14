import { arrow } from './scene/aim'
import { Application, Graphics, Sprite, Text } from 'pixi.js'
import { Arena, timing } from './animation/arena'
import { positions } from './scene/layout'
import { portrait } from './scene/token'

const field=document.querySelector<HTMLElement>('#field')!
const message=document.querySelector<HTMLElement>('#status')!
const size=document.querySelector<HTMLSelectElement>('#size')!
const speed=document.querySelector<HTMLSelectElement>('#speed')!
const pause=document.querySelector<HTMLButtonElement>('#pause')!
const sound=document.querySelector<HTMLButtonElement>('#sound')!
let enabled=true, paused=false
let audio:AudioContext|undefined
function unlock(){
  if(!enabled||!window.AudioContext)return
  audio??=new AudioContext()
  if(audio.state==='suspended')void audio.resume()
}
function hit(){
  if(!audio||!enabled)return
  const t=audio.currentTime
  const tone=audio.createOscillator(), gain=audio.createGain()
  tone.type='triangle'
  tone.frequency.setValueAtTime(370,t)
  tone.frequency.exponentialRampToValueAtTime(48,t+.12)
  gain.gain.setValueAtTime(.34,t)
  gain.gain.exponentialRampToValueAtTime(.001,t+.19)
  tone.connect(gain).connect(audio.destination)
  tone.start(t)
  tone.stop(t+.2)
}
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
  const guide=new Graphics()
  let cursor:{x:number,y:number}|undefined
  const marks=new Graphics()
  const sparks=new Graphics()
  let arena:Arena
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
    cursor=undefined
    chosen=-1
    paused=false
    pause.textContent='Пауза'
    arena=new Arena(Number(size.value))
    app.stage.removeChildren()
    units.forEach(u=>u.destroy({texture:true,textureSource:true}))
    labels.forEach(l=>l.destroy())
    app.stage.addChild(marks)
    units=arena.shown.map((_,i)=>{
      const s=new Sprite(makeTexture(i))
      s.anchor.set(.5)
      return app.stage.addChild(s)
    })
    app.stage.addChild(sparks)
    labels=arena.shown.map((_,i)=>{
      const l=new Text({text:friendly(i)?'−1':'−2',style:{fontFamily:'Georgia',fontSize:34,
        fontWeight:'bold',fill:0xffebc0,stroke:{color:0x571629,width:5}}})
      l.anchor.set(.5)
      return app.stage.addChild(l)
    })
    app.stage.addChild(guide)
    message.textContent='Выберите бойца или проведите им к цели'
    resize()
  }
  function render(){
    marks.clear()
    sparks.clear()
    units.forEach((s,i)=>{
      const {x,y,r}=points[i]
      s.position.set(x,y)
      s.scale.set(r/160)
      s.alpha=arena.spent.has(i)&&!arena.busy(i) ? .56 : 1
      s.visible=arena.shown[i]>0
      labels[i].visible=false
      if(chosen===i || chosen>=0&&!friendly(i)&&arena.ready(i)){
        marks.circle(x,y,r*.98).stroke({width:3,color:friendly(i)?0xffdb75:0xff8179})
      }
    })
    for(const {from,to,elapsed:t} of arena.tracks){
      const a=points[from],b=points[to],u=units[from]
      const dt=t-timing.contact
      if(t<timing.release){
        const move=t<95?-.09*Math.sin(t/95*Math.PI/2):
          dt<0?-.09+.89*((t-95)/165)**2:.8*(1-dt/220)**3
        u.position.set(a.x+(b.x-a.x)*move,a.y+(b.y-a.y)*move)
        u.scale.set(a.r/160*(1+.09*Math.sin(t/480*Math.PI)))
      }
      if(dt<0)continue
      const p=dt/(timing.end-timing.contact)
      if(!arena.shown[to]&&dt<190){
        units[to].visible=true
        units[to].alpha=1-dt/190
        units[to].scale.set(b.r/160*(1-dt/230))
      }
      if(dt<170)units[to].y-=Math.sin(Math.PI*dt/170)*b.r*.22
      for(let k=0;k<14;k++){
        const angle=k*Math.PI/7
        const radius=b.r*(.45+(k%3+2)*p)
        sparks.circle(b.x+Math.cos(angle)*radius,b.y+Math.sin(angle)*radius,3*(1-p))
          .fill({color:k%2?0xffbb57:0xfff6d2,alpha:1-p})
      }
      for(const i of [from,to]){
        const l=labels[i]
        l.visible=true
        l.alpha=Math.min(1,(1-p)*3)
        l.scale.set(Math.min(1,points[i].r/38))
        l.position.set(units[i].x,units[i].y-p*points[i].r)
      }
    }
    guide.clear()
    message.hidden=false
    if(chosen>=0 && cursor){
      const i=targetAt(cursor)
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
    return {x:e.clientX-box.left,y:e.clientY-box.top}
  }
  function targetAt(pos:{x:number,y:number}){
    return points.findIndex(({x,y,r},i)=>arena.shown[i]>0 &&
      Math.hypot(pos.x-x,pos.y-y)<=r)
  }
  field.onpointermove=e=>{
    if(paused||chosen<0||!(pointer===e.pointerId || (pointer===undefined&&e.pointerType==='mouse')))return
    cursor=local(e)
    render()
  }
  field.onpointerleave=()=>{if(pointer===undefined){cursor=undefined;render()}}
  field.onpointerdown=e=>{
    if(paused||pointer!==undefined)return
    unlock()
    const i=targetAt(local(e))
    if(i<0){chosen=-1;cursor=undefined;message.textContent='Выберите бойца';render();return}
    if(friendly(i)){
      if(!arena.ready(i))return
      chosen=i
      message.textContent='Выберите противника'
    }
    cursor=local(e)
    pointer=e.pointerId
    field.setPointerCapture(pointer)
    render()
  }
  field.onpointerup=e=>{
    if(pointer!==e.pointerId)return
    pointer=undefined
    const i=targetAt(local(e))
    cursor=undefined
    if(paused||chosen<0||i<0||friendly(i)){
      if(i<0){chosen=-1;message.textContent='Выберите бойца'}
      render()
      return
    }
    if(arena.attack(chosen,i)){
      chosen=-1
      message.textContent=arena.spent.size===arena.count?'Серия завершена · Нажмите «Сброс»':'Выберите следующего бойца'
    }else message.textContent='Цель занята · Выберите другую'
    render()
  }
  field.onpointercancel=()=>{pointer=undefined;cursor=undefined;chosen=-1;message.textContent='Выберите бойца';render()}
  pause.onclick=()=>{
    paused=!paused
    pointer=undefined
    cursor=undefined
    render()
    pause.textContent=paused?'Дальше':'Пауза'
  }
  sound.onclick=()=>{
    enabled=!enabled
    sound.setAttribute('aria-pressed',String(enabled))
    sound.textContent=enabled?'Звук ✓':'Тихо'
    unlock()
  }
  size.onchange=reset
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=reset
  reset()
  new ResizeObserver(resize).observe(field)
  app.ticker.add(ticker=>{
    if(paused||document.hidden||!arena.tracks.length)return
    const contacts=arena.advance(Math.min(ticker.deltaMS,50)*Number(speed.value))
    for(const contact of contacts){
      for(const i of [contact.from,contact.to]){
        units[i].texture.destroy(true)
        units[i].texture=makeTexture(i)
      }
    }
    if(contacts.length)hit()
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
