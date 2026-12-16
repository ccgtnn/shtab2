import {sphereDamage} from './match.ts'
import type {Arena} from '../animation/arena.ts'
import type {Turn} from '../scene/creature/turn.ts'
import type {CardInstance} from '../domain/cards.ts'
import {loadFrames,cardSurface,drawCard,ornament,colors,type Face} from '../workshop/render.ts'
import {faces,defaults} from '../creatures/settings.ts'
import {drawHero} from '../heroes/render.ts'
import {desktop,defaults as phone} from '../heroes/settings.ts'
import {surface} from '../scene/creature/render.ts'
import {layerCache} from '../scene/creature/cache.ts'
import type {Device} from './layout.ts'

async function load(file:string){
  const img=new Image()
  img.src=import.meta.env.BASE_URL+'art/'+file
  await img.decode()
  return img
}
const lineup=['06','12','02','13','01','08','17'] as const
type Portrait=typeof lineup[number]
export async function assets(){
  const textures=await loadFrames(load)
  const pictures=new Map(await Promise.all([...lineup,'serafina','irga'].map(async name=>[name,await load(name+'.webp')] as const)))
  const [fire,burst,trail]=await Promise.all(['core','burst','trail'].map(key=>load('fire/fire-'+key+'.jpg')))
  const cards=([...lineup.slice(0,2),'fire',...lineup.slice(2),'fire','06'] as (Portrait|'fire')[]).map((id,i)=>{
    const spell=id==='fire'
    const face:Face={title:spell?'Огненная сфера':faces[id],description:spell?'Наносит '+sphereDamage+' ед. урона.':'',legend:i===3||i===7,
      kind:spell?'spell':'creature',color:Object.values(colors)[i%3],cost:[2,3,4,6,1,5,3,7,4,2][i],attack:2+i%5,health:3+i%4}
    const pattern=spell?ornament(textures.spell,face.color):undefined
    const views=[true,false].map(mini=>{
      const ctx=cardSurface(mini)
      drawCard(ctx,face,spell?fire:pictures.get(id)!,textures,pattern,mini)
      return ctx.canvas
    })
    const data={name:face.title,description:face.description,cost:face.cost,art:id}
    const instance:CardInstance={id:i+1,card:spell?{...data,kind:'spell',spell:'fireball'}:
      {...data,kind:'creature',attack:face.attack,health:face.health}}
    const [mini,full]=views
    return {instance,views,legend:face.legend,source:{mini,full,gold:full,color:face.color,image:spell?fire:pictures.get(id)!}}
  })
  function portraits(profile:Device){
    const heroes=new Map<number,{hp:number,canvas:HTMLCanvasElement}>()
    function hero(side:number,hp:number){
      const old=heroes.get(side)
      if(old?.hp===hp)return old.canvas
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=520
      const pen=canvas.getContext('2d')!
      pen.translate(260,260);pen.scale(1.35,1.35)
      drawHero(pen,pictures.get(side?'irga':'serafina')!,{...(profile==='phone'?phone:desktop),
        ally:!side,hp,armor:side?0:4,attack:side?0:3,secrets:side?1:0,quest:false,mini:0,bleed:false})
      heroes.set(side,{hp,canvas})
      return canvas
    }
    const cache=layerCache()
    const rendered=new Map<number,{key:string,paint:ReturnType<typeof surface>}>()
    function unit(arena:Arena,id:number,state:Turn['state']){
      const card=arena.card(id)
      const enemy=!arena.friendly(id)
      const i=enemy?id-arena.count:id
      const face=card?.art??lineup[(i+(enemy?4:0))%7]
      const hp=arena.shown[id],baseHP=arena.baseHP[id],attack=arena.power(id)
      const legend=card?cards.find(c=>c.instance.card===card)?.legend??false:i===1
      const key=[face,hp,attack,baseHP,state,legend].join('/')
      const old=rendered.get(id)
      if(old?.key===key)return old.paint
      const paint=surface(cache,pictures.get(face)!,{...defaults(profile),face,
        side:enemy?'enemy':'ally',hp,baseHP,attack,armor:0,legend,state,poison:false,rattle:false},.85)
      rendered.set(id,{key,paint})
      return paint
    }
    return {hero,unit}
  }
  return {cards,portraits,fire,burst,trail,faces:new Map(cards.map(c=>[c.instance.card,c.source]))}
}
export type Art=Awaited<ReturnType<typeof assets>>
