// The two renderers share the same effect, including its masks and mesh deformation.
type Ink={color:number,alpha?:number}
export interface Brush {
  clear():this
  circle(x:number,y:number,r:number):this
  moveTo(x:number,y:number):this
  lineTo(x:number,y:number):this
  closePath():this
  poly(points:number[]):this
  rect(x:number,y:number,w:number,h:number):this
  fill(style:Ink|number):this
  stroke(style:Ink&{width:number}):this
}
type Layer={visible:boolean,alpha:number,tint:number}
export interface Stage {
  graphics():Brush
  portrait(mask?:Brush):Layer&{y:number,scale:{set(n:number):void},blendMode:string}
  mesh(vertices:Float32Array,uvs:Float32Array,indices:Uint32Array):Layer&{
    position:{set(x:number,y:number):void},rotation:number,autoUpdate:boolean}
}
export function portraitUV(vertices:ArrayLike<number>){
  return Float32Array.from(vertices,(v,i)=>((i%2?152:160)+140.5*v)/320)
}
