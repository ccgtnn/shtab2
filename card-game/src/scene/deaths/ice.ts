import type {Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {crystal,frost} from '../../animation/elements.ts'
import {DeathView,portraitUV} from './view.ts'

// One textured mesh. The same vertices define the translucent crystal faces.
const faces=Array.from({length:12},(_,i)=>{
  const angle=(i+.5)*Math.PI/6
  const x=Math.cos(angle),y=Math.sin(angle)
  return {x,y,points:[0,0,x+.268*y,y-.268*x,x-.268*y,y+.268*x]}
})
const uv=portraitUV(faces.flatMap(face=>face.points))
const indices=Uint32Array.from({length:36},(_,i)=>i)

export class Ice extends DeathView{
  private vertices=new Float32Array(uv.length)
  private shell
  constructor(texture:Texture){
    super()
    this.shell=this.mesh(texture,this.vertices,uv,indices)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear(),freeze=clamp(t/.34),u=clamp((t-.5)*2)
    this.shell.tint=(Math.round(255-154*freeze)<<16)+(Math.round(255-34*freeze)<<8)+255
    this.shell.alpha=1-u
    const v=this.vertices
    for(let i=0;i<faces.length;i++){
      const {points,x,y}=faces[i],pose=crystal(i,t)
      const c=Math.cos(pose.angle),s=Math.sin(pose.angle),j=i*6
      for(let n=0;n<6;n+=2){
        const a=points[n]-x*.62,b=points[n+1]-y*.62
        v[j+n]=x*.62+pose.x+a*c-b*s
        v[j+n+1]=y*.62+pose.y+a*s+b*c
      }
      const alpha=clamp(freeze*2-(i%4)*.28)*pose.alpha
      if(!alpha)continue
      const mx=(v[j+2]+v[j+4])/2,my=(v[j+3]+v[j+5])/2
      g.poly([v[j],v[j+1],v[j+2],v[j+3],mx,my]).fill({color:0xd7ffff,alpha:.43*alpha})
      g.poly([v[j],v[j+1],mx,my,v[j+4],v[j+5]]).fill({color:0x43acff,alpha:.29*alpha})
      g.moveTo(v[j],v[j+1]).lineTo(v[j+2],v[j+3]).lineTo(v[j+4],v[j+5])
        .stroke({color:0xc5fbff,width:.018,alpha})
      if(!u){
        const p=frost(i,freeze)
        g.moveTo(p[0],p[1]).lineTo(p[2],p[3]).moveTo(p[6],p[7])
          .lineTo(p[4],p[5]).lineTo(p[8],p[9]).stroke({color:0xf1ffff,width:.035,alpha})
      }
    }
    if(!u)return
    for(let i=0;i<count;i++){
      const a=i*2.4,d=.64+u*(.8+i%5*.28)
      const x=Math.cos(a)*d,y=Math.sin(a)*d+u*u,r=.055*(1-u)
      if(i%2)g.circle(x,y,r*1.65).fill({color:0xadefff,alpha:.42*(1-u)})
      else g.poly([x-r,y,x+r,y-r*2,x,y+r]).fill({color:0xeaffff,alpha:1-u})
    }
  }
}
