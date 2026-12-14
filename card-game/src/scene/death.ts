import { Container, Graphics, MeshSimple, Sprite, type Texture } from 'pixi.js'
import { burnLine,cells,clamp,deathPose,fracture,fragment,mote,shards,type Death } from '../animation/death'

// A fixed polygon avoids coarse tessellation of the unit-radius halo.
const ring=Array.from({length:48},(_,i)=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)]).flat()
const uv=new Float32Array(shards.flatMap(s=>s.vertices.map((v,i)=>
  ((i%2?152:160)+140.5*v)/320)))
const indices=new Uint32Array(shards.flatMap((_,i)=>
  [3,4,5,3,5,0,3,0,1,3,1,2].map(n=>n+i*6)))

class Remnant extends Container{
  private light=new Graphics()
  private image:Sprite
  private stencil?:Graphics
  private pieces?:MeshSimple
  private vertices?:Float32Array
  constructor(d:Death,texture:Texture){
    super()
    this.scale.set(d.r)
    this.image=this.addChild(new Sprite(texture))
    this.image.anchor.set(.5,152/320)
    this.image.scale.set(1/140.5)
    if(d.kind==='break'){
      this.vertices=new Float32Array(uv.length)
      this.pieces=this.addChild(new MeshSimple({texture,vertices:this.vertices,uvs:uv,indices}))
    }else{
      this.stencil=this.addChild(new Graphics())
      this.image.mask=this.stencil
    }
    this.addChild(this.light)
  }
  dispose(){
    const geometry=this.pieces?.geometry
    this.image.mask=null
    this.destroy({children:true})
    geometry?.destroy(true)
  }
  draw(d:Death){
    const {x,y,angle}=deathPose(d)
    this.position.set(x,y)
    this.rotation=angle
    const t=clamp(d.age/d.duration)
    const g=this.light.clear()
    if(d.kind==='break'){
      this.image.visible=t<.16
      const mesh=this.pieces!
      mesh.visible=!this.image.visible
      if(mesh.visible){
        fracture(this.vertices!,t)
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
    }else if(d.kind==='burn'){
      const mask=this.stencil!.clear()
      mask.moveTo(-1.05,-1.05)
      for(let j=0;j<=36;j++){
        const x=j/18-1,y=burnLine(x,t)
        mask.lineTo(x,y)
        if(x*x+y*y<=1){
          const fade=1-clamp((t-.64)/.36)
          g.circle(x,y,.139).fill({color:0xff470a,alpha:.22*fade})
          g.circle(x,y,.046).fill({color:0xffe994,alpha:.95*fade})
        }
      }
      mask.lineTo(1.05,-1.05).closePath().fill(0xffffff)
      g.circle(0,-.74,.44).fill({color:0xff751b,alpha:.18*clamp(t*2)*(1-t)})
    }else{
      const mask=this.stencil!.clear()
      let visible=false
      for(const cell of cells){
        const size=clamp((cell.until-t)*7)/6
        if(size<=0)continue
        visible=true
        mask.rect(cell.x+1/12-size/2,cell.y+1/12-size/2,size,size)
      }
      if(visible)mask.fill(0xffffff)
      this.image.visible=visible
      const glow=Math.sin(Math.PI*t)**.6
      g.poly(ring).stroke({width:.16,color:0x6740ff,alpha:.35*glow})
      g.poly(ring).stroke({width:.035,color:0x96fff9,alpha:glow})
    }
    const count=Math.round(d.density*.24)
    for(let i=0;i<count;i++){
      const {x,y,alpha}=mote(i,t,d.kind)
      if(alpha<=.001)continue
      const r=(.025+i%4*.009)*alpha
      if(d.kind==='break'){
        if(i%2)g.circle(x,y,r*2.8).fill({color:0xc7ac91,alpha:.22*alpha})
        else g.poly([x-r,y,x+r,y-r,x,y+r]).fill({color:0xffdb9c,alpha})
      }else if(d.kind==='burn'){
        g.circle(x,y,r).fill({color:i%3?0xffab35:0x918585,alpha})
      }else{
        g.moveTo(x,y).lineTo(x*.96,y+.16*alpha).stroke({color:0x9380ff,width:r,alpha:.52*alpha})
        g.circle(x,y,r).fill({color:0xaffffc,alpha})
      }
    }
  }
}

export class DeathLayer extends Container{
  private views=new Map<Death,Remnant>()
  sync(deaths:Death[],units:Sprite[]){
    for(const [d,view] of this.views){
      if(deaths.includes(d))continue
      view.dispose()
      this.views.delete(d)
    }
    for(const d of deaths){
      let view=this.views.get(d)
      if(!view){
        view=this.addChild(new Remnant(d,units[d.id].texture))
        this.views.set(d,view)
      }
      view.draw(d)
    }
  }
}
