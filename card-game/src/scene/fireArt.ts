import {CanvasSource,Texture} from 'pixi.js'
import {additiveAlpha} from './lightningArt.ts'

const files={
  core:['fire-core.jpg',512,512],
  burst:['fire-burst.jpg',512,512],
  trail:['fire-trail.jpg',768,256],
  rock:['meteor-rock.webp',512,512],
} as const
export type FireArt=Record<keyof typeof files|'haze',Texture>
export async function fireArt(base:string){
  const art={} as FireArt
  const canvas=(w:number,h:number)=>{
    const c=document.createElement('canvas')
    c.width=w
    c.height=h
    return c.getContext('2d')!
  }
  const texture=(ctx:CanvasRenderingContext2D)=>
    new Texture({source:new CanvasSource({resource:ctx.canvas,autoGenerateMipmaps:false})})
  try{
    for(const key of Object.keys(files) as (keyof typeof files)[]){
      const [file,w,h]=files[key]
      const image=new Image()
      image.src=base+'art/fire/'+file
      await image.decode()
      const ctx=canvas(w,h)
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(image,0,0,w,h)
      if(key!=='rock')additiveAlpha(ctx,w,h)
      art[key]=texture(ctx)
    }
    const haze=canvas(96,96)
    const gradient=haze.createRadialGradient(48,48,0,48,48,48)
    gradient.addColorStop(0,'white')
    gradient.addColorStop(.48,'rgba(255,255,255,.43)')
    gradient.addColorStop(1,'rgba(255,255,255,0)')
    haze.fillStyle=gradient
    haze.fillRect(0,0,96,96)
    art.haze=texture(haze)
    return art
  }catch(error){
    for(const image of Object.values(art))image.destroy(true)
    console.warn('Огненные заклинания недоступны',error)
  }
}
