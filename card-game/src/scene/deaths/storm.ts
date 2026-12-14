import type {Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {bolt,charge,stripShift} from '../../animation/elements.ts'
import {DeathView,portraitUV} from './view.ts'

const strips=Array.from({length:8},(_,i)=>i)
const rest=new Float32Array(strips.flatMap(i=>{
  const y=i/4-1
  return [-1,y,1,y,1,y+.25,-1,y+.25]
}))
const uv=portraitUV(rest)
const indices=new Uint32Array(strips.flatMap(i=>[0,1,2,0,2,3].map(n=>4*i+n)))

export class Storm extends DeathView{
  private vertices=rest.slice()
  private image
  constructor(texture:Texture){
    super()
    this.image=this.mesh(texture,this.vertices,uv,indices)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear(),flash=charge(t),u=clamp((t-.56)/.44)
    this.image.alpha=1-clamp((t-.49)/.16)
    this.image.visible=t<.65
    if(this.image.visible){
      for(const i of strips){
        const shift=stripShift(i,t)
        for(let j=i*8;j<i*8+8;j+=2)this.vertices[j]=rest[j]+shift
      }
      const energy=clamp(t/.46)*(1-clamp((t-.53)/.12))
      for(let i=0;i<5;i++){
        const p=bolt(i,t)
        for(const width of [.082,.024]){
          g.moveTo(0,0)
          for(let j=2;j<=8;j+=2)g.lineTo(p[j],p[j+1])
          g.moveTo(p[4],p[5]).lineTo(p[10],p[11]).lineTo(p[12],p[13])
          g.stroke({width,color:width>.05?0x318fff:0xcdffff,alpha:energy*(width>.05 ? .36:.92)})
        }
      }
    }
    if(flash>0)g.circle(0,0,1).fill({color:0x89e6ff,alpha:.74*flash})
    if(!u)return
    g.circle(0,0,1+u*.47).stroke({color:0x46cdff,width:.048,alpha:.68*(1-u)})
    for(let i=0;i<count;i++){
      const a=i*2.4,d=.18+(i%6)*.12+u*(2-u)*(1+i%4*.22)
      const x=Math.cos(a)*d,y=Math.sin(a)*d
      g.moveTo(x*.88,y*.88).lineTo(x,y).stroke({color:0x219dff,width:.046,alpha:.76*(1-u)})
      g.circle(x,y,.042*(1-u)).fill({color:0xc3fbff,alpha:1-u})
    }
  }
}
