import type {Texture} from 'pixi.js'
import {fracture,fragment,shards,mote,clamp} from '../../animation/death.ts'
import {DeathView,portraitUV} from './view.ts'

const uv=portraitUV(shards.flatMap(s=>s.vertices))
const indices=new Uint32Array(shards.flatMap((_,i)=>
  [3,4,5,3,5,0,3,0,1,3,1,2].map(n=>n+i*6)))

export class Shatter extends DeathView{
  private image
  private vertices=new Float32Array(uv.length)
  private pieces
  constructor(texture:Texture){
    super()
    this.image=this.portrait(texture)
    this.pieces=this.mesh(texture,this.vertices,uv,indices)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear()
    this.image.visible=t<.16
    const mesh=this.pieces
    mesh.visible=!this.image.visible
    if(mesh.visible){
      fracture(this.vertices,t)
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
