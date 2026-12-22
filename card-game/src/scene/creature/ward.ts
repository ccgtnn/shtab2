import type {CreatureState} from '../../domain/creatureStates.ts'

export function wardKind(state:CreatureState){
  return state.ward?'all':state.enemyWardOwners?.length?'enemy':undefined
}

// A split arc above the brow keeps the portrait and lower status marks free.
export function spellWard(c:CanvasRenderingContext2D,kind:'all'|'enemy',t:number){
  c.save()
  c.translate(0,-166)
  c.lineJoin='round'
  c.lineCap='round'
  const pulse=.5+.5*Math.cos(t*3)
  const edge=c.createLinearGradient(-109,0,109,0)
  for(const [p,color] of [[0,'#b980ff00'],[.28,'#b87bff'],[.5,'#fff5ff'],[.72,'#b87bff'],[1,'#b980ff00']] as const)
    edge.addColorStop(p,color)
  c.beginPath()
  c.moveTo(-110,34);c.quadraticCurveTo(-72,1,-27,-4)
  c.moveTo(110,34);c.quadraticCurveTo(72,1,27,-4)
  c.strokeStyle=edge;c.lineWidth=7;c.stroke()
  c.beginPath()
  c.moveTo(0,-37);c.lineTo(29,-6);c.lineTo(0,25);c.lineTo(-29,-6);c.closePath()
  c.fillStyle='#23123e';c.fill()
  c.strokeStyle='#140b25';c.lineWidth=13;c.stroke()
  c.strokeStyle=edge;c.lineWidth=6;c.stroke()
  c.shadowColor='#c66aff';c.shadowBlur=4+3*pulse
  c.strokeStyle='#efcdff';c.lineWidth=8
  c.beginPath();c.moveTo(-19,15);c.lineTo(19,-27);c.stroke()
  if(kind==='all'){
    c.fillStyle='#f5dfff'
    for(const x of [-49,49]){
      c.beginPath();c.arc(x,-12,5+pulse,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
}
