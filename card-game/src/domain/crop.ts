export type Crop={zoom:number,panX:number,panY:number}
export const centered:Crop={zoom:100,panX:0,panY:0}
export function validCrop(value:unknown):value is Crop{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3)return false
  const {zoom,panX,panY}=value as Crop
  return [zoom,panX,panY].every(Number.isInteger)&&zoom>=100&&zoom<=220&&Math.abs(panX)<=100&&Math.abs(panY)<=100
}
export function cropBox(aw:number,ah:number,{zoom,panX,panY}=centered){
  const scale=Math.max(300/aw,456/ah)*(zoom/100)
  const w=scale*aw,h=scale*ah
  return {w,h,x:(300-w)*(.5-panX/200),y:(456-h)*(.35-panY*(panY>0 ? .35 : .65)/100)}
}
