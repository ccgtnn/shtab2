import {MeshSimple,type Texture} from 'pixi.js'
import {clamp} from '../animation/death.ts'
import type {Shot} from '../animation/fire.ts'
import type {Circle} from './aim.ts'

const segments=16
const uv=new Float32Array((segments+1)*4)
const indices=new Uint32Array(segments*6)
for(let i=0;i<=segments;i++){
  const u=.78*(1-i/segments),k=i*2
  uv.set([u,0,u,1],4*i)
  if(i<segments)indices.set([k,k+1,k+2,k+2,k+1,k+3],6*i)
}

// Walk the sampled path backwards by distance, not by frame count. The UV
// stops under the projectile, so the trail cannot spawn a second head.
export class FireRibbon extends MeshSimple{
  constructor(texture:Texture){
    super({texture,vertices:new Float32Array(uv.length),uvs:uv.slice(),indices:indices.slice()})
    this.blendMode='add'
  }
  follow(s:Shot,light:number){
    const {trail,head,impact}=s,heavy=s.kind==='meteor'
    const collapse=impact?clamp(s.age/(heavy?116:95)):0
    const radius=head.r
    const end=impact?.point??head
    let available=0,last:Circle=end
    for(let i=trail.length-1;i>=0;i--){
      const p=trail[i]
      available+=Math.hypot(last.x-p.x,last.y-p.y)
      last=p
    }
    const reach=radius*(heavy?6.4:7.8)
    const length=Math.min(available,reach)*(1-collapse)
    if(length<.01){this.visible=false;return}
    let i=trail.length,from:Circle=end,to:Circle=end,distance=0,span=0
    const v=this.vertices
    for(let j=0;j<=segments;j++){
      const t=j/segments,d=length*t
      while(i>0&&(span===0||distance+span<d)){
        distance+=span
        from=to
        to=trail[--i]
        span=Math.hypot(from.x-to.x,from.y-to.y)
      }
      const f=clamp((d-distance)/(span||1))
      const x=from.x+(to.x-from.x)*f,y=from.y+(to.y-from.y)*f
      const width=radius*(heavy?3.1:3.6)*(1-.55*t)*(1-collapse)*(span?1/span:0)
      const nx=(to.y-from.y)*width,ny=(from.x-to.x)*width
      v[4*j]=x-nx*.52
      v[4*j+1]=y-ny*.52
      v[4*j+2]=x+nx*.48
      v[4*j+3]=y+ny*.48
    }
    this.alpha=clamp(light*(1-collapse)**2*clamp(available/reach))
    this.visible=this.alpha>.003
  }
}
