import {veilContact,veilPower} from '../../animation/burnVeil.ts'
import {frameClock} from '../../heroes/timeline.ts'
import {layerCache} from '../../scene/creature/cache.ts'
import {surface} from '../../scene/creature/render.ts'
import {lightTexture} from '../../scene/lightTexture.ts'
import {damage} from '../../arena/combat.ts'
import {defaults} from '../settings.ts'
import {heat,type Kind} from './heat.ts'
import {mark} from './marks.ts'

const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!
const hit=button('hit'),size=button('size'),loop=document.querySelector<HTMLInputElement>('#loop')!
const status=document.querySelector('#status')!
const clock=frameClock()
const screens=Array.from(document.querySelectorAll('canvas'),el=>el.getContext('2d')!)
async function load(file:string){
  const image=new Image()
  image.src=import.meta.env.BASE_URL+'art/'+file
  await image.decode()
  return image
}
async function start(){
  const faces=['06','02','08'] as const
  const images=await Promise.all(faces.map(key=>load(key+'.webp')))
  const trail=lightTexture(await load('fire/fire-trail.jpg'),true)
  const flames=heat(),cache=layerCache()
  const units=faces.map((face,i)=>[6,4].map(hp=>surface(cache,images[i],{
    ...defaults('phone'),face,armor:0,attack:3,hp,baseHP:6
  },1.5)))
  let start=clock.seconds()+1.6,face=0,small=false,previous=-1
  hit.disabled=false
  hit.onclick=()=>{start=clock.seconds()}
  loop.onchange=()=>{start=loop.checked?clock.seconds()+.6:Infinity}
  size.onclick=()=>{small=!small;size.setAttribute('aria-pressed',String(small))}
  button('face').onclick=()=>{face=(face+1)%faces.length}
  clock([t=>{
    if(t-previous<.031)return true
    previous=t
    if(t-start>4.6&&loop.checked)start=t
    const dt=t-start
    const power=veilPower(dt)
    const dealt=dt>=veilContact&&dt<2.7
    const label=dealt?'−2 ОЗ　·　Остался один уровень':'Два уровня горения'
    if(status.textContent!==label)status.textContent=label
    screens.forEach((c,index)=>{
      const k=index as Kind,el=c.canvas,w=el.clientWidth,h=el.clientHeight
      const dpr=Math.min(devicePixelRatio,2)
      if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){
        el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)
      }
      c.setTransform(dpr,0,0,dpr,0,0)
      c.clearRect(0,0,w,h)
      const r=Math.min(w*.37,h*.36,small?(innerWidth<700?30:66):140)
      c.translate(w/2,h*.52)
      c.save()
      c.scale(r/136,r/136)
      units[face][Number(dealt)](c,t,0,undefined,1,ctx=>{
        ctx.save()
        ctx.scale(136,136)
        flames(ctx,k,t,power,trail)
        ctx.restore()
      })
      c.restore()
      c.save()
      c.scale(r,r)
      mark(c,k,dealt?1:2,r)
      c.restore()
      damage(c,{x:0,y:-r*.12,r:r*.57},2,(dt-veilContact)*1000,'strike')
    })
    return true
  }],100)
}
start().catch(e=>{status.textContent='Не удалось загрузить мастерскую';console.error(e)})
