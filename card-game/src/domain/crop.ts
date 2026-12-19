export type Crop={zoom:number,panX:number,panY:number,fit?:true}
export const centered:Crop={zoom:100,panX:0,panY:0}
export const maxCardZoom=360
export const fitted:Crop={...centered,fit:true}
export function validCrop(value:unknown,card=false):value is Crop{
  if(!value||typeof value!=='object'||Array.isArray(value))return false
  const {zoom,panX,panY,fit}=value as Crop
  if(Object.hasOwn(value,'fit')&&(!card||fit!==true))return false
  return Object.keys(value).length===(fit?4:3)&&[zoom,panX,panY].every(Number.isInteger)&&
    zoom>=100&&zoom<=(fit?maxCardZoom:220)&&Math.abs(panX)<=100&&Math.abs(panY)<=100
}
// The inner frame begins 10 px from each edge. Old saved crops filled the entire card.
const fitScale=(aw:number,ah:number)=>Math.min(280/aw,436/ah)
const coverScale=(aw:number,ah:number)=>Math.max(300/aw,456/ah)
export function fittedZoom(aw:number,ah:number,crop:Crop){
  return crop.fit?crop.zoom:Math.round(crop.zoom*coverScale(aw,ah)/fitScale(aw,ah))
}
export function cropBox(aw:number,ah:number,{zoom,panX,panY,fit}=fitted){
  const scale=(fit?fitScale:coverScale)(aw,ah)*(zoom/100)
  const w=scale*aw,h=scale*ah
  const fx=.5-panX/200,fy=.35-panY*(panY>0 ? .35 : .65)/100
  if(!fit)return {w,h,x:(300-w)*fx,y:(456-h)*fy}
  // Keep the whole illustration at 100%, then pan over the original image area.
  const extra=Math.max(0,h-fitScale(aw,ah)*ah)
  return {w,h,x:150-w/2+Math.max(0,w-280)*panX/200,y:10-extra*(.5-panY/200)}
}

// Retain the image point under the centre of the fitted illustration.
export function zoomAtCenter(aw:number,ah:number,start:Crop,zoom:number):Crop{
  const old=cropBox(aw,ah,start),base=cropBox(aw,ah),next=cropBox(aw,ah,{...fitted,zoom})
  function shift(origin:number,size:number,anchor:number,newSize:number,room:number){
    if(room<=0)return 0
    const offset=(.5-(anchor-origin)/size)*newSize
    return Math.max(-100,Math.min(100,Math.round(200*offset/room)))
  }
  return {fit:true,zoom,panX:shift(old.x,old.w,150,next.w,next.w-280),
    panY:shift(old.y,old.h,base.y+base.h/2,next.h,next.h-base.h)}
}
