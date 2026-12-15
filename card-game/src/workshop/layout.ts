import { handArea } from '../animation/handLayout.ts'

export const kinds = ['creature','spell','weapon'] as const
export type Kind = typeof kinds[number]
export const gallery = [false,true].flatMap(legend=>kinds.map(kind=>({kind,legend})))
// Body origin (0,0). Reserve space for gem tips and the astrolabe.
export const boxes = {
  legend:[57,-43,186,186*1000/2464],
  mana:[-23,-21,84,76], attack:[-20,400,76,77], health:[246,404,74,70],
} as const

export function miniSize(w:number,h:number){
  const slot=handArea(w,h,true,5)
  const scale=Math.min(slot.width/348,slot.height/528)
  return {width:348*scale,height:528*scale}
}

export function wrap(text:string,width:number,measure:(s:string)=>number){
  const lines:string[]=[]
  for(const word of text.split(' ')){
    const line=lines.at(-1)
    if(line && measure(line+' '+word)<=width) lines[lines.length-1]+=' '+word
    else lines.push(word)
  }
  return lines
}
