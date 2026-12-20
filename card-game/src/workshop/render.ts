import {crest,innerRim} from './cardFrame.ts'
import type {Faction} from '../domain/factions.ts'
import {paintStats,steel} from '../scene/statPaint.ts'
import type {Stats} from '../scene/statLayout.ts'
import {paintMarks,marks,type Marks} from '../scene/creature/marks.ts'
import type {UnitAbilities} from '../domain/cards.ts'
import {cropBox,type Crop} from '../domain/crop.ts'
import {boxes} from './layout.ts'
import {lettering,type Print} from './lettering.ts'
export {labels} from './lettering.ts'

export type Face = Print & {
  faction?:Faction,
  badges?:{style:Marks&Stats,effects:UnitAbilities},
  crop?:Crop,
  cost:number, attack:number, health:number
}
export type Textures = Record<'silver'|'gold'|'mana'|'health'|'attack'|'legend'|'spell'|'weapon',HTMLImageElement>
export function cardSurface(mini:boolean){
  const canvas=document.createElement('canvas')
  const scale=mini?1:2
  canvas.width=348*scale
  canvas.height=528*scale
  const ctx=canvas.getContext('2d')!
  ctx.setTransform(scale,0,0,scale,24*scale,48*scale)
  return ctx
}

export const colors={'Бирюзовый':'#48e1de','Багровый':'#ff4769','Фиолетовый':'#bb8aff'}
export async function loadFrames(load:(file:string)=>Promise<HTMLImageElement>){
  const names=['silver','gold','mana','attack','health','legend','spell','weapon'] as const
  return Object.fromEntries(await Promise.all(names.map(async key=>
    [key,await load('cards/'+key+'.webp')]))) as Textures
}


// Tint only the ornament's alpha mask. Reuse the result for both metals and the hand.
export function ornament(image:HTMLImageElement,color:string){
  const layer=document.createElement('canvas')
  layer.width=image.naturalWidth
  layer.height=image.naturalHeight
  const ctx=layer.getContext('2d')!
  ctx.drawImage(image,0,0)
  ctx.globalCompositeOperation='source-in'
  ctx.fillStyle=color
  ctx.fillRect(0,0,layer.width,layer.height)
  return layer
}

type PrintedFace=Omit<Face,'cost'> & {increased?:boolean,discounted?:boolean,cost:number|'—'}
// Caller sets the transform for a 300 × 456 body, with 24/48/24/24 bleed.
// Reuse a tiny colour wash across hand thumbnails, without sampling pixels on the CPU.
let wash:CanvasRenderingContext2D|undefined
function handBackdrop(ctx:CanvasRenderingContext2D,art:CanvasImageSource,aw:number,ah:number,
  x:number,w:number,end:number){
  if(!wash){
    const canvas=ctx.canvas.ownerDocument.createElement('canvas')
    canvas.width=10;canvas.height=32
    wash=canvas.getContext('2d')!
  }
  wash.clearRect(0,0,10,32)
  wash.drawImage(art,0,ah*.72,aw,ah*.28,0,0,10,2)
  const start=end-52
  const shade=ctx.createLinearGradient(0,start,0,456)
  shade.addColorStop(0,'rgba(7,22,28,0)')
  shade.addColorStop(52/(456-start),'rgba(7,22,28,.25)')
  shade.addColorStop(1,'rgba(7,22,28,.88)')
  wash.drawImage(wash.canvas,0,0,10,2,0,2,10,30)
  wash.globalCompositeOperation='destination-in'
  const blend=wash.createLinearGradient(0,2,0,2+30*52/(456-start))
  blend.addColorStop(0,'transparent')
  blend.addColorStop(1,'black')
  wash.fillStyle=blend
  wash.fillRect(0,0,10,32)
  wash.globalCompositeOperation='source-over'
  ctx.drawImage(wash.canvas,0,2,10,30,x,start,w,456-start)
  ctx.fillStyle=shade
  ctx.fillRect(0,start,300,456-start)
}

export function drawCard(ctx:CanvasRenderingContext2D,face:PrintedFace,art:HTMLImageElement|HTMLCanvasElement,
  textures:Textures,pattern:HTMLCanvasElement|undefined,mode:boolean|'hand'=false){
  const mini=!!mode,hand=mode==='hand'
  ctx.save()
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(4,4,292,448,14)
  ctx.clip()
  ctx.fillStyle='#07161c'
  ctx.fillRect(0,0,300,456)
  const aw='naturalWidth' in art?art.naturalWidth:art.width
  const ah='naturalHeight' in art?art.naturalHeight:art.height
  const {w,h,x,y}=cropBox(aw,ah,face.crop)
  ctx.drawImage(art,x,y,w,h)
  if(mini&&y+h<450)handBackdrop(ctx,art,aw,ah,x,w,y+h)
  else if(y+h<450){
    const end=y+h
    const fade=ctx.createLinearGradient(0,end-Math.min(84,h*.28),0,end)
    fade.addColorStop(0,'rgba(7,22,28,0)')
    fade.addColorStop(1,'#07161c')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,300,456)
  }
  if(!mini||hand){
    const shade=ctx.createLinearGradient(0,166,0,456)
    shade.addColorStop(0,'rgba(0,12,17,0)')
    shade.addColorStop(.36,hand?'rgba(0,12,17,.76)':'rgba(0,12,17,.88)')
    shade.addColorStop(.62,hand?'rgba(3,19,25,.86)':'#031319')
    ctx.fillStyle=shade
    ctx.fillRect(0,166,300,290)
  }
  ctx.restore()
  ctx.drawImage(face.legend?textures.gold:textures.silver,0,0,300,456)
  innerRim(ctx,face.color,mini,face.legend)
  if(pattern){
    if(face.kind==='spell') ctx.drawImage(pattern,12,12,276,432)
    if(face.kind==='weapon') ctx.drawImage(pattern,10,9,280,438)
  }
  if(face.faction)crest(ctx,face.faction,face.color,face.legend,!!face.badges?.effects.armor)
  if(!mini||hand) lettering(ctx,face,hand)
  if(face.kind==='creature'&&face.badges){
    const {style,effects}=face.badges
    if(effects.armor)paintStats(ctx,style,steel,.125,false,[{kind:'armor',value:effects.armor,x:280,y:18,w:36,h:38}])
    const keys=marks.filter(key=>effects[key])
    const r=keys.length===4?20:22
    paintMarks(ctx,style,keys.map((key,i)=>({key,r,x:150+(i-(keys.length-1)/2)*(2*r+5),y:433})))
  }
  if(face.legend) ctx.drawImage(textures.legend,...boxes.legend)
  function gem(key:'mana'|'attack'|'health',value:number|'—'){
    const [x,y,width,height]=boxes[key]
    ctx.drawImage(textures[key],x,y,width,height)
    const cx=x+width/2, cy=y+height/2+2
    ctx.font='900 '+(mini?55:45)+'px Arial, sans-serif'
    ctx.lineJoin='round'
    ctx.lineWidth=mini?10:6
    ctx.strokeStyle='#080911'
    ctx.fillStyle=key==='mana'&&face.discounted?'#75ff9d':key==='mana'&&face.increased?'#ffad86':'#fff'
    ctx.strokeText(String(value),cx,cy,52)
    ctx.fillText(String(value),cx,cy,52)
  }
  gem('mana',face.cost)
  if(face.kind!=='spell'){
    gem('attack',face.attack)
    gem('health',face.health)
  }
  ctx.restore()
}
