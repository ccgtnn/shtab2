import type {Player} from '../domain/duel.ts'
export const crops={
  'vb2-flawless-21':[.5,.39,.75],
  'vb2-flawless-22':[.5,.5,1],
  'vb2-cult-21':[.5,.39,.75],
  'vb2-cult-22':[.5,.5,1],
  'vb2-mirage-21':[.5,.39,.75],
  'vb2-mirage-22':[.5,.5,1],
  'vb2-growth-21':[.5,.39,.75],
  'vb2-growth-22':[.5,.5,1],
  'vb2-sun-21':[.5,.34,.66],
  'vb2-sun-22':[.5,.5,1],
  'warrior-04':[.5,.30,.74],
  'priest-10':[.50,.30,.72]
} as const
export function heroFace(player:Pick<Player,'seat'|'faction'>|undefined,side:number){
  switch(player?.faction){
    case 'flawless':return 'vb2-flawless-21'
    case 'cult':return 'vb2-cult-21'
    case 'mirage':return 'vb2-mirage-21'
    case 'growth':return 'vb2-growth-21'
    case 'sun':return 'vb2-sun-21'
    case 'legions':return 'warrior-04'
    case 'arcanum':return 'priest-10'
    case 'college':return 'serafina'
    default:return (player?.seat??side)?'irga':'serafina'
  }
}

export function cropFace(image:HTMLImageElement,key:string){
  if(!Object.hasOwn(crops,key))return image
  const [cx,cy,scale]=crops[key as keyof typeof crops]
  const face=document.createElement('canvas')
  const size=face.width=face.height=Math.round(image.width*scale)
  face.getContext('2d')!.drawImage(image,cx*image.width-size/2,cy*image.height-size/2,size,size,0,0,size,size)
  return face
}
