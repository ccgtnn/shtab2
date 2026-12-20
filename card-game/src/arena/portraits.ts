import {artPath} from '../domain/gallery.ts'
import {cropFace} from '../shared/heroFace.ts'
import {load} from '../workshop/cardArt.ts'

const faces=new Map<string,Promise<HTMLImageElement|HTMLCanvasElement>>()
export function portrait(key:string){
  let image=faces.get(key)
  if(!image){
    image=load(artPath(key)).then(img=>cropFace(img,key))
    faces.set(key,image)
    image.catch(()=>faces.delete(key))
  }
  return image
}
