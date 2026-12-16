import {variants} from './placementVariants.ts'
import {placementPose,placementSizes} from '../../animation/abilityCue.ts'
import {noise,tau} from '../../summon/stage.ts'
import {auraBounds} from './aura.ts'
import {pigments,type Pigment} from './markArt.ts'

type Look=Parameters<typeof auraBounds>[0]&{
  placementStyle:'A'|'B'|'C'|keyof typeof variants,placementSize:number,placementColor:Pigment,placementPower:number
}
function bounds(s:Look){
  const {x,y}=auraBounds({...s,auraEdge:0})
  return {x:Math.max(x,y*.78),y}
}
export function placementRoom(s:Look){
  const {x,y}=bounds(s)
  return Math.ceil(Math.max(x*1.82,y*1.7)*placementSizes.max/100)+5
}

// All cues originate behind the rim. Badges and targeting arrows stay above.
export function placementPaint(c:CanvasRenderingContext2D,s:Look){
  const {x,y}=bounds(s)
  const palette=pigments[s.placementColor]
  const [light,mid]=palette
  const style=s.placementStyle
  const scale=s.placementSize/100
  const glow=c.createRadialGradient(0,0,112,0,0,219)
  glow.addColorStop(0,mid+'00')
  glow.addColorStop(.32,light)
  glow.addColorStop(.6,mid+'80')
  glow.addColorStop(1,mid+'00')
  const draw=style==='A'||style==='B'||style==='C'?classic(style,c,light,mid):variants[style](c,palette)
  return (t:number)=>{
    if(t<=0||t>=1)return
    const pose=placementPose(t)
    const {alpha,reach}=pose
    const power=alpha*s.placementPower/100
    c.save()
    c.scale(x*scale/145,y*scale/145)
    c.globalAlpha=power*.88
    c.fillStyle=glow
    c.fillRect(-220,-220,440,440)
    c.strokeStyle=light
    c.fillStyle=light
    c.lineWidth=2
    c.globalAlpha=power
    draw(t,power,pose)
    c.fillStyle=light
    for(let i=0;i<20;i++){
      const a=tau*noise(i+18),r=130+(40+noise(i)*65)*reach
      c.globalAlpha=power*(.55+.45*Math.sin(i+15*t))
      c.fillRect(Math.cos(a)*r,Math.sin(a)*r,3,4+noise(i)*5)
    }
    c.restore()
  }
}

type Pose=ReturnType<typeof placementPose>
function classic(style:'A'|'B'|'C',c:CanvasRenderingContext2D,light:string,mid:string){
  if(style==='A'){
    const ray=new Path2D('M-11 -113 Q-3 -133 0 -207 Q3 -133 11 -113Z')
    return (t:number,_power:number,{reach}:Pose)=>{
      c.rotate(t*.2)
      for(let i=0;i<24;i++){
        c.rotate(tau/24)
        c.save()
        c.scale(1,.59+(.41+(i%3===0?.16:0))*reach)
        c.fillStyle=i%3===0?'#fffcef':light
        c.fill(ray)
        c.restore()
      }
      c.beginPath()
      c.arc(0,0,129+94*reach,0,tau)
      c.stroke()
    }
  }
  if(style==='B'){
    const gem=new Path2D('M0 -13 L8 0 L0 13 L-8 0 Z M0 -7 L-4 0 L0 7 L4 0 Z')
    return (t:number,_power:number,{open,reach}:Pose)=>{
      c.rotate(.94*reach+t*.4)
      c.scale(.7+.3*open,.7+.3*open)
      for(const r of [164,202,208]){
        c.beginPath()
        c.arc(0,0,r,0,tau)
        c.stroke()
      }
      for(let i=0;i<16;i++){
        c.rotate(tau/16)
        c.save()
        c.translate(0,-183)
        if(i%2)c.rotate(Math.PI/2)
        c.fill(gem,'evenodd')
        c.restore()
      }
    }
  }
  const feather=new Path2D('M80 2 Q146 -58 245 -83 Q198 -9 112 14 Z')
  const vein=new Path2D('M101 4 Q177 -44 230 -72')
  const plume=c.createLinearGradient(110,0,240,-65)
  plume.addColorStop(0,mid+'55')
  plume.addColorStop(.7,mid)
  plume.addColorStop(1,light)
  return (_t:number,_power:number,{open,fade}:Pose)=>{
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      for(let i=5;i>=0;i--){
        c.save()
        c.rotate(.2-open*.48+i*.14+fade*.25)
        c.scale((.56+.44*open)*(1-i*.052),1)
        c.fillStyle=plume
        c.fill(feather)
        c.stroke(feather)
        c.stroke(vein)
        c.restore()
      }
      c.restore()
    }
  }
}
