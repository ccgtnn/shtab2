import {artPath} from '../domain/gallery.ts'
import {bounded} from './loading.ts'

type Images={
  thumbnail:(id:string)=>HTMLImageElement
  pictures:Map<string,HTMLImageElement>
}

export function artLoader({thumbnail,pictures}:Images,load:(file:string)=>Promise<HTMLImageElement>){
  const ready=new Set<string>()
  const pending=new Map<string,Promise<void>>()

  async function decode(id:string){
    try{
      await bounded(thumbnail(id).decode(),9000,id)
    }catch(error){
      // thumbnail caches the Image before decoding. A retry needs a new Image.
      pictures.delete(id)
      if(!id.startsWith('vb2-'))throw error
      pictures.set(id,await bounded(load(artPath(id,'tokens')),6000,id))
    }
    ready.add(id)
  }

  return async (required:Iterable<string>,progress?:(done:number,total:number)=>void)=>{
    const ids=[...required].filter(id=>!ready.has(id))
    let done=0
    await Promise.all(ids.map(async id=>{
      // A failed batch may still have other cards in flight when the user retries.
      let work=pending.get(id)
      if(!work){
        work=decode(id).finally(()=>pending.delete(id))
        pending.set(id,work)
      }
      await work
      progress?.(++done,ids.length)
    }))
  }
}
