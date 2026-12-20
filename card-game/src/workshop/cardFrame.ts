import {gems,sigils} from '../shared/cardSymbols.ts'
import {metal,gold,steel} from '../scene/statPaint.ts'
import type {Faction,Rarity} from '../domain/factions.ts'

type Pen=CanvasRenderingContext2D
const emblems=new Map<Faction,Path2D>()
const stones=new Map<Rarity,Path2D>()
let shield:Path2D|undefined

// The upper right corner also holds the armour counter on a creature.
export const crestBox=(armor:boolean)=>({x:245,y:armor?61:6,w:40,h:50})

export function crest(c:Pen,id:Faction,color:string,legend:boolean,armor:boolean){
  const {x,y,w}=crestBox(armor)
  const rim=legend?gold:steel
  if(!emblems.has(id))emblems.set(id,new Path2D(sigils[id]))
  const path=emblems.get(id)!
  shield??=new Path2D('M-20 -22H20L18 10Q18 17 0 28Q-18 17 -18 10Z')
  c.save()
  c.translate(x+w/2,y+22)
  c.shadowColor='#000d'
  c.shadowBlur=5
  c.shadowOffsetY=2
  c.fillStyle=metal(c,23,rim)
  c.fill(shield)
  c.shadowBlur=c.shadowOffsetY=0
  c.strokeStyle='#120f16'
  c.lineWidth=1.3
  c.stroke(shield)
  c.save()
  c.scale(.88,.88)
  c.fillStyle=color
  c.fill(shield)
  const enamel=c.createLinearGradient(0,-22,0,28)
  enamel.addColorStop(0,'#000a')
  enamel.addColorStop(.2,'#ffffff14')
  enamel.addColorStop(.52,'#0003')
  enamel.addColorStop(1,'#000b')
  c.fillStyle=enamel
  c.fill(shield)
  c.stroke(shield)
  c.restore()
  c.fillStyle=legend?'#ffe7a4':'#e9f3ff'
  c.fillRect(-15,-19,30,1)
  c.translate(-13,-13)
  c.scale(26/32,26/32)
  c.strokeStyle='#070e19aa'
  c.lineWidth=2.5
  c.lineJoin='round'
  c.stroke(path)
  c.fillStyle=legend?'#fff1ba':'#fffaf0'
  c.fill(path,'evenodd')
  c.restore()
}

export function jewel(c:Pen,id:Rarity,rim:string,hand:boolean){
  const {color,vertices}=gems[id]
  if(!stones.has(id))stones.set(id,new Path2D('M'+gems[id].points+'Z'))
  const stone=stones.get(id)!
  c.save()
  c.translate(150,308.5)
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    c.beginPath()
    c.moveTo(8,-2.6);c.lineTo(42,0);c.lineTo(8,2.6)
    c.fillStyle=rim
    c.fill()
    c.restore()
  }
  const scale=hand ? .59 : .54
  c.scale(scale,scale)
  c.translate(-16,-16)
  c.lineJoin='round'
  c.strokeStyle='#020e16'
  c.lineWidth=8
  c.stroke(stone)
  c.strokeStyle=rim
  c.lineWidth=4
  c.stroke(stone)
  c.fillStyle=color
  c.fill(stone)
  vertices.forEach(([x,y],i)=>{
    const [u,v]=vertices[(i+1)%vertices.length]
    c.beginPath()
    c.moveTo(x,y);c.lineTo(u,v);c.lineTo(16,16)
    c.fillStyle=i<vertices.length/2?'#0006':'#fff5'
    c.fill()
  })
  c.translate(8,8)
  c.scale(.5,.5)
  c.fillStyle=color
  c.fill(stone)
  c.strokeStyle='#fff9'
  c.lineWidth=2
  c.stroke(stone)
  c.restore()
}

// The bevel follows the chosen tint, including a manually recoloured card.
export function innerRim(c:Pen,color:string,mini:boolean,legend:boolean){
  c.save()
  c.beginPath()
  c.roundRect(11,11,278,434,10)
  c.lineWidth=mini?5:3
  c.strokeStyle=color
  c.stroke()
  if(!mini){
    const light=c.createLinearGradient(0,10,0,446)
    for(const [at,tone] of [[0,'#fff6'],[.18,'#0003'],[.47,'#fff4'],[.57,'#0001'],[.96,'#0005'],[1,'#fff5']] as const)
      light.addColorStop(at,tone)
    c.strokeStyle=light
    c.lineWidth=1
    c.stroke()
    for(const side of [-1,1]){
      c.save()
      c.translate(150+139*side,220)
      c.beginPath()
      c.moveTo(0,-38);c.lineTo(4,0);c.lineTo(0,38);c.lineTo(-4,0);c.closePath()
      c.fillStyle=metal(c,15,legend?gold:steel)
      c.fill()
      c.strokeStyle='#000a'
      c.stroke()
      c.rotate(Math.PI/4)
      c.fillStyle=color
      c.fillRect(-2,-2,4,4)
      c.restore()
    }
  }
  c.restore()
}
