import {line,ring} from '../shared/cardBack.ts'

// Closed two-leaf steel shutter, in the same 64-unit space as the power icon.
export function weaponCover(c:CanvasRenderingContext2D){
  const metal=c.createLinearGradient(-12,-30,9,32)
  ;['#bac9d9','#53657b','#23334a','#10192c','#43566a'].forEach((v,i)=>metal.addColorStop(i/4,v))
  c.fillStyle=metal
  c.fillRect(-32,-32,64,64)
  for(const sign of [-1,1]){
    c.save()
    c.scale(sign,1)
    line(c,[1,-32,1,32],'#0a101e',2)
    line(c,[2,-32,2,32],'#b9daff55',1)
    for(const y of [-1,1]){
      c.save()
      c.scale(1,y)
      line(c,[3,20,14,13,23,2,17,14,3,23],'#0a1729',1,true)
      line(c,[3,23,17,14,23,2],'#d2ecff66',1)
      c.restore()
    }
    line(c,[32,-7,22,-5,18,0,22,5,32,7],'#987043',1,true)
    line(c,[31,-6,22,-4,19,0],'#ffdf9b',1.6)
    line(c,[31,6,22,4,19,0],'#472c20',2)
    c.restore()
  }
  ring(c,27,'#0a1020',3)
  ring(c,25,'#9aaac0',.8)
  line(c,[0,-15,11,0,0,15,-11,0],'#101524',1,true)
  line(c,[0,-13,9,0,0,13,-9,0,0,-13],'#daa760',2)
  line(c,[0,-10,6,0,0,9,-6,0],'#355872',1,true)
  line(c,[0,-10,0,0,-6,0],'#a4d8df',1,true)
}
