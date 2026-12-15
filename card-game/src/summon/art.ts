import type {Card} from '../domain/cards'
import {cardSurface,colors,drawCard,loadFrames} from '../workshop/render'

const samples=[
  ['02','Ловчий Бездны','Фиолетовый',2,3,2,'При атаке наносит 3 урона цели.'],
  ['12','Стальной страж','Бирюзовый',4,2,6,'Его броня держит удар.'],
  ['01','Хранитель врат','Багровый',3,2,4,'На страже прохода между мирами.'],
  ['13','Железный дозор','Фиолетовый',5,5,4,'Держит пост до конца битвы.'],
  ['06','Скиталец','Багровый',1,1,2,'Идёт по следам разлома.'],
  ['08','Каменный исполин','Бирюзовый',6,6,7,'Бьёт на 6 урона.'],
] as const

async function load(file:string){
  const image=new Image()
  image.src=import.meta.env.BASE_URL+'art/'+file
  await image.decode()
  return image
}
export type Art={image:HTMLImageElement,mini:HTMLCanvasElement,gold:HTMLCanvasElement,full:HTMLCanvasElement,color:string}
const files={
  core:'fire/fire-core',burst:'fire/fire-burst',trail:'fire/fire-trail',
  orb:'lightning/lightning-orb',flash:'lightning/lightning-flash',
  streak:'lightning/lightning-streak',ring:'lightning/lightning-ring',
}
export type Effects=Record<keyof typeof files,HTMLCanvasElement>
export async function prepare(){
  // Keep only the downsampled effects in memory on phones.
  const fx={} as Effects
  for(const key of Object.keys(files) as (keyof Effects)[]){
    const image=await load(files[key]+'.jpg')
    const canvas=document.createElement('canvas')
    canvas.width=key==='trail'?768:512
    canvas.height=key==='trail'?256:512
    const ctx=canvas.getContext('2d')!
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    // Additive blending on a transparent canvas also accumulates alpha.
    // Preserve premultiplied light while letting the CSS background show through.
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
    const rgba=pixels.data
    for(let i=0;i<rgba.length;i+=4){
      const peak=Math.max(rgba[i],rgba[i+1],rgba[i+2])
      rgba[i+3]=peak<=4?0:peak
      if(peak<=4)continue
      const scale=255/peak
      rgba[i]*=scale
      rgba[i+1]*=scale
      rgba[i+2]*=scale
    }
    ctx.putImageData(pixels,0,0)
    fx[key]=canvas
  }
  const [frames,hero,images]=await Promise.all([loadFrames(load),load('serafina.webp'),
    Promise.all(samples.map(([id])=>load(id+'.webp')))])
  const faces=new Map<Card,Art>()
  samples.forEach(([art,name,faction,cost,attack,health,description],i)=>{
    const card:Card={kind:'creature',name,art,cost,attack,health,description}
    const color=colors[faction],image=images[i]
    function face(mini:boolean,legend=art==='08'){
      const ctx=cardSurface(mini)
      drawCard(ctx,{...card,title:name,attack,health,color,legend},image,frames,undefined,mini)
      return ctx.canvas
    }
    faces.set(card,{color,image,mini:face(true),full:face(false),gold:face(false,true)})
  })
  return {hero,faces,fx}
}
