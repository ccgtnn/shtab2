import {fracture,fragment,shards,mote,clamp} from '../../animation/death.ts'
import {type Stage,portraitUV} from './stage.ts'

const uv=portraitUV(shards.flatMap(s=>s.vertices))
const indices=new Uint32Array(shards.flatMap((_,i)=>
  [3,4,5,3,5,0,3,0,1,3,1,2].map(n=>n+i*6)))

export function Shatter(stage:Stage){
  const vertices=new Float32Array(uv.length)
  const image=stage.portrait()
  const pieces=stage.mesh(vertices,uv,indices)
  const light=stage.graphics()
  return (t:number,count:number)=>{
    const g=light.clear()
    image.visible=t<.16
    const mesh=pieces
    mesh.visible=!image.visible
    if(mesh.visible){
      fracture(vertices,t)
      mesh.alpha=fragment(0,t).alpha
    }
    if(t<.26){
      const v=clamp(t/.16)
      g.circle(0,0,1).fill({color:0xffedbf,alpha:.86*Math.sin(v*Math.PI)})
      for(const {vertices:p} of shards){
        g.moveTo(p[0],p[1]).lineTo(p[0]+(p[2]-p[0])*clamp(v*2),p[1]+(p[3]-p[1])*clamp(v*2))
        if(v>.5)g.lineTo(p[2]+(p[4]-p[2])*(2*v-1),p[3]+(p[5]-p[3])*(2*v-1))
        g.stroke({color:0xfff4bf,width:.034,alpha:1-clamp((t-.16)/.1)})
      }
    }
    for(let i=0;i<count;i++){
      const {x,y,alpha}=mote(i,t,'break')
      if(alpha<=.001)continue
      const r=(.025+i%4*.009)*alpha
      if(i%2)g.circle(x,y,r*2.8).fill({color:0xc7ac91,alpha:.22*alpha})
      else g.poly([x-r,y,x+r,y-r,x,y+r]).fill({color:0xffdb9c,alpha})
    }
  }
}
