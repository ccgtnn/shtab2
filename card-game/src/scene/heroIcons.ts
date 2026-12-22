type Pen=CanvasRenderingContext2D
const tiles={armor:0,damage:1,heal:2,shoot:3,lifeDraw:4,equip:5,boost:6,summon:7}
type Kind=keyof typeof tiles
export const powerTile=(kind:Kind)=>tiles[kind]

export function paintPower(c:Pen,atlas:HTMLImageElement,kind:Kind){
  const i=powerTile(kind),d=atlas.naturalWidth/4
  c.drawImage(atlas,i%4*d,Math.floor(i/4)*d,d,d,-32,-32,64,64)
}

// The rim casts a deeper shadow along the top. Keep the blade centre clear.
export function weaponInset(c:Pen){
  const shade=c.createRadialGradient(0,3,13,0,1,30)
  shade.addColorStop(0,'rgba(4,7,18,0)')
  shade.addColorStop(.51,'rgba(4,7,18,.23)')
  shade.addColorStop(.85,'rgba(2,4,11,.73)')
  shade.addColorStop(1,'rgba(0,1,6,.97)')
  c.fillStyle=shade
  c.fillRect(-32,-32,64,64)
}
