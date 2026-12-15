import {Container,Graphics,Text} from 'pixi.js'
import type {HandMotion} from '../animation/hand'
import type {Circle} from './aim'

export class Mana extends Container {
  private glow=new Graphics()
  private readout=new Text({text:'10/10',style:{fontFamily:'Georgia',fontSize:18,
    fontWeight:'bold',fill:0xe4fcff,stroke:{color:0x071932,width:3}}})
  constructor(){
    super()
    this.addChild(this.glow)
    for(let i=0;i<6;i++)this.glow.circle(0,0,19+i*3).fill({color:0x26bfff,alpha:.09})
    const gem=this.addChild(new Graphics())
    gem.roundRect(-8,-13,76,26,13).fill({color:0x09172f,alpha:.94}).stroke({color:0x529ed5,width:1})
    gem.poly([0,-19,13,-5,10,8,0,19,-10,8,-13,-5]).fill(0x1779ed).stroke({width:2,color:0xa1faff})
    gem.poly([0,-18,-12,-5,-4,-2]).fill(0xeaffff)
    gem.poly([0,-18,-4,-2,7,-4]).fill(0x63eaff)
    gem.poly([-4,-2,7,-4,0,18]).fill(0x29c6ff)
    gem.poly([7,-4,12,-5,9,8,0,18]).fill(0x1747b2)
    this.readout.anchor.set(.5)
    this.readout.x=40
    this.addChild(this.readout)
  }
  draw(hero:Circle,mana:number,motion:HandMotion){
    const scale=Math.min(1.25,(hero.x-hero.r-12)/90,Math.max(.68,hero.r/36))
    this.scale.set(scale)
    this.position.set(hero.x-hero.r-8-68*scale,hero.y-hero.r*.05)
    this.readout.text=mana+'/10'
    const age=motion.bursts.at(-1)?.age??460
    const pulse=Math.sin(Math.PI*Math.sqrt(age/460))
    this.glow.alpha=.3+.7*pulse
    this.glow.scale.set(1+.46*pulse)
    this.readout.alpha=1-.54*Math.sin(Math.PI*Math.min(1,age/220))
  }
}

export function sparks(g:Graphics,motion:HandMotion){
  g.clear()
  for(const {pose:p,age} of motion.bursts){
    const t=age/460
    const flash=Math.max(0,1-age/150)
    if(flash)g.roundRect(p.x-p.width/2,p.y-p.height/2,p.width,p.height,p.width*.08)
      .fill({color:0xffffef,alpha:flash}).stroke({color:0x80edff,width:7,alpha:flash*.65})
    for(let i=0;i<16;i++){
      const a=i*2.4,r=p.width*(.18+(.52+i%5*.13)*(1-(1-t)**2))
      const x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r-p.height*t*.52
      const size=(1-t)*(2+i%4)
      g.circle(x,y,size*2).fill({color:0x52caff,alpha:.28*(1-t)})
      g.poly([x,y-size*1.6,x+size*.62,y,x,y+size*1.6,x-size*.62,y]).fill({color:0xf5ffff,alpha:1-t})
    }
  }
}
