import {CanvasSource,Texture} from 'pixi.js'
import {cloudPlates} from './cloudPlates.ts'

export function cloudArt(){
  return cloudPlates().map(canvas=>new Texture({source:new CanvasSource({resource:canvas,autoGenerateMipmaps:false})}))
}
