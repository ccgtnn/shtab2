import {MeshSimple,type Texture} from 'pixi.js'
import {clamp} from '../animation/death.ts'
import type {Point} from './aim.ts'

const parts=6,corners=5
const shape=Array.from({length:parts*corners},(_,i)=>{
  const angle=i*2*Math.PI/corners
  const radius=.35+.19*Math.cos(i*5.1)
  return {x:radius*Math.cos(angle),y:radius*Math.sin(angle)}
})
const uv=new Float32Array(shape.flatMap(({x,y},j)=>{
  const a=Math.floor(j/corners)*2.4
  return [.5+.17*Math.cos(a)+x*.28,.5+.17*Math.sin(a)+y*.28]
}))
const indices=new Uint32Array(Array.from({length:parts},(_,i)=>{
  const j=i*corners
  return [j,j+1,j+2,j,j+2,j+3,j,j+3,j+4]
}).flat())

// Six independently tumbling cuts of the original rock in one normal-blended mesh.
export class FireShards extends MeshSimple{
  constructor(texture:Texture){
    super({texture,vertices:new Float32Array(uv.length),uvs:uv.slice(),indices:indices.slice()})
  }
  fly(p:Point,r:number,age:number,k:number){
    const v=this.vertices
    this.visible=true
    this.alpha=clamp(k*(1-clamp((age-430)/450)))
    for(let i=0;i<parts;i++){
      const t=clamp(age/(645+41*i)),a=i*2.4+.27
      const x=p.x+Math.cos(a)*r*(2.3+i%3)*t
      const y=p.y+r*((Math.sin(a)*2.2-2.6)*t+5*t*t)
      const d=r*(.43+i%3*.14)*(1-t**3)
      const angle=i+t*(i%2?7:-9)
      const c=Math.cos(angle),s=Math.sin(angle)
      for(let j=i*corners;j<(i+1)*corners;j++){
        const q=shape[j]
        v[j*2]=x+d*(q.x*c-q.y*s)
        v[j*2+1]=y+d*(q.x*s+q.y*c)
      }
    }
  }
}
