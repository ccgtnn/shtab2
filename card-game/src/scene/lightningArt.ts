import {CanvasSource,Texture} from 'pixi.js'

const names=['orb','streak','flash','ring'] as const
export type LightningArt=Record<typeof names[number],Texture>
const size=512

// Decode one image at a time. Only the downsampled canvas reaches Pixi.
export async function lightningArt(base:string){
  const art={} as LightningArt
  try{
    for(const name of names){
      const image=new Image()
      image.src=base+'art/lightning/lightning-'+name+'.jpg'
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const ctx=canvas.getContext('2d')!
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(image,0,0,size,size)
      if(name==='streak'){
        // Taper the halo at both ends, preserving the centre line and faint branches.
        const pixels=ctx.getImageData(0,0,size,size)
        for(let y=0;y<size;y++)for(let x=0;x<72;x++){
          const keep=Math.min(1,x/72+Math.exp(-(((y-255.5)/10)**2)))
          for(const col of [x,size-1-x])pixels.data[4*(y*size+col)+3]=255*keep
        }
        ctx.putImageData(pixels,0,0)
      }
      art[name]=new Texture({source:new CanvasSource({resource:canvas,autoGenerateMipmaps:false})})
    }
    return art
  }catch(error){
    for(const texture of Object.values(art))texture.destroy(true)
    console.warn('Гроза недоступна, используется классический разряд',error)
  }
}
