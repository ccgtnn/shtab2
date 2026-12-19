import {fit,type Board} from './layout.ts'
export {crops,heroFace} from '../shared/heroFace.ts'

export function manaBox(b:Board,s:Board['sides'][number]){
  const {phone,hero,w,h,settings:o}=b
  const dir=b.flank&&!s.side?-1:1
  const size=(phone?fit(w*.228,72,100):fit(hero*2.4,110,148))*o.mana/100
  const width=Math.min(w-8,size),height=width*(phone?.69:.44)
  const base=phone?(b.flank?s.x+dir*w*.344:w*.125):s.x-hero*2.48-width/2
  return {width,height,x:fit(base+w*o.manaX/100,width/2+4,w-width/2-4),
    y:fit(s.y+h*o.manaY/100,height/2+4,h-height/2-4)}
}

// Fit the rotated corners and the curve of the fan into the top margin.
// Phone profiles already include a one-percent vertical inset.
export function rivalCards(b:Board,n:number){
  const o=b.settings
  const pitch=.68*o.fan/100
  const width=Math.min((b.top-4)/1.85,b.w*.53/Math.max(1,1+(n-1)*pitch))*o.cover/100
  const half=Math.min(b.w/2,(1+(n-1)*pitch)*width/2)
  const x=fit(b.w*(.5+o.coverX/100),half,b.w-half)
  const y=fit(b.top*.55+b.h*(o.coverY-(b.phone?1:0))/100,width*.7,b.h-width*.7)
  return Array.from({length:n},(_,i)=>{
    const t=i-(n-1)/2
    return {x:x+t*width*pitch,y:y-Math.abs(t)*width*.035,width,angle:-t*.051*o.tilt/100}
  })
}

export function heroSlot(b:Board,side:Board['sides'][number],kind:'weapon'|'power'){
  const {w,h,hero,settings:o}=b
  const r=Math.min(w*.09,hero*.47,36)*o[kind]/100
  const dx=kind==='weapon'?-1:1
  const x=side.x+dx*1.51*hero+w*(kind==='weapon'?o.weaponX:o.powerX)/100
  const y=side.y+h*(kind==='weapon'?o.weaponY:o.powerY)/100
  return {x:fit(x,r+3,w-r-3),y:fit(y,r+3,h-r-3),r}
}
