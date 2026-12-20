import {clamp,mote} from '../../animation/death.ts'
import {light,noise,type Pen} from '../../summon/stage.ts'
import {halo} from '../../summon/effects.ts'

export type Kind=0|1|2
// Advect a seamless turbulence texture upwards. The same time sample drives
// the curling edges, bright roots and suspended embers at every refresh rate.
function turbulence(){
  const field=new Float32Array(256*256)
  for(let step=32;step>=2;step/=2){
    const n=256/step
    const random=(x:number,y:number)=>noise((x%n)+(y%n)*n+step)
    const smooth=(t:number)=>t*t*(3-2*t)
    for(let y=0;y<256;y++){
      const b=Math.floor(y/step),v=smooth(y/step-b)
      for(let x=0;x<256;x++){
        const a=Math.floor(x/step),u=smooth(x/step-a)
        const lo=random(a,b)*(1-u)+random(a+1,b)*u
        const hi=random(a,b+1)*(1-u)+random(a+1,b+1)*u
        field[y*256+x]+=((lo*(1-v)+hi*v)-.5)*Math.sqrt(step/32)
      }
    }
  }
  return field
}
let field:Float32Array
function sample(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8
  return (field[a+c]*(1-u)+field[b+c]*u)*(1-v)+(field[a+d]*(1-u)+field[b+d]*u)*v
}
export function heat(){
  field??=turbulence()
  const layer=document.createElement('canvas')
  const w=layer.width=192,h=layer.height=224
  const ctx=layer.getContext('2d')!,frame=ctx.createImageData(w,h)
  const data=frame.data
  return (c:Pen,k:Kind,t:number,power:number,trail:HTMLCanvasElement)=>{
    const drift=t*56
    data.fill(0)
    for(let i=0;i<w;i++){
      const x=i/80-1.2,edge=Math.abs(x)
      const sides=k===1
      const root=Math.sqrt(Math.max(0,1-x*x))*.96
      const base=sides ? .15+edge**3:1-.42*edge
      const length=k===0?(.22+power*.85)*base:
        k===1 ? .18+edge*.22+power*1.69*base:
        .15+power*(1.86+.29*Math.cos(t*7-x*5))
      const bank=clamp(((sides?1.16:1.035)-edge)*(sides?6:10))
      for(let j=Math.max(0,Math.floor((1.6+root-length*1.55)*80));j<h;j++){
        const y=j/80-1.6
        const curl=sample(i*.92,j*.84+drift)
        const d=(root-y)/length
        const flow=sample(i*1.58+curl*24,j*.79+drift*1.36)
        const flame=sample(i*2.2+flow*21,j*1.12+drift*1.67)
        const plume=(.65+flow*.69+flame*.36-d)*1.5
        const lip=clamp((root-y+.085+flow*.06)*16)
        const arc=k===2 ? .8+.15*curl:1
        // The tips curl back over the shoulders of the round frame.
        const contour=sides?clamp((1.18-edge-Math.max(0,-y)*.24+curl*.16)*5):1
        const f=clamp(plume*arc)*lip*bank*contour*clamp((y+1.6)*2.6)
        if(f<=0)continue
        const o=4*(j*w+i)
        data[o]=255
        data[o+1]=Math.min(250,20+215*f*f+(k===0?15:0))
        data[o+2]=Math.max(0,(f-.78)*560)
        data[o+3]=255*clamp(f*1.6)*(.67+.24*power)
      }
    }
    ctx.putImageData(frame,0,0)
    c.save()
    c.globalCompositeOperation='screen'
    c.drawImage(layer,-1.2,-1.6,2.4,2.8)
    c.restore()
    for(let i=0;i<7;i++){
      const a=(i-3)*.41
      light(c,trail,.96*Math.sin(a),.96*Math.cos(a),.85,.3+.22*power,
        (.24+.14*Math.sin(i*7+t*4))*(1+power*.3),-a)
    }
    for(let i=0;i<32;i++){
      const u=(t*(.44+.43*noise(i+4))+noise(i))%1
      const seed=(i*37%53)/53
      const m=mote(i,u*.45+seed*.55,'burn')
      const x=m.x+.05*Math.sin(u*8+i),y=.94-.45*x*x-u*(.5+power+noise(i)*.8)
      const a=m.alpha*(.53+.42*Math.sin(i+t*9))
      halo(c,x,y,.045,'#ff6409',a)
      c.fillStyle='rgba(255,210,106,'+a+')'
      c.fillRect(x,y,.012,.018+noise(i+2)*.025)
    }
  }
}
