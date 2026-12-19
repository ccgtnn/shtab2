export const backs={star:'Полярная звезда',frost:'Ледяная роза',ember:'Пламя',eclipse:'Затмение'}
export const frames={profile:'Из мастерской',C1:'Магическое стекло',C2:'Энергия',C3:'Обсидиан',C4:'Небесный металл'}
export type Back=keyof typeof backs
export type DeckLook={back:Back,frame:keyof typeof frames}
const key=(id:string)=>'voidbreakers.deckLook.1.'+id

export function deckLook(id:string):DeckLook{
  try{
    const data=JSON.parse(localStorage.getItem(key(id))??'null')
    if(typeof data?.back==='string'&&Object.hasOwn(backs,data.back)&&
       typeof data.frame==='string'&&Object.hasOwn(frames,data.frame))return {back:data.back,frame:data.frame}
  }catch{}
  return {back:'star',frame:'profile'}
}
export function saveLook(id:string,look:DeckLook){
  localStorage.setItem(key(id),JSON.stringify(look))
}
export function heroFrame(frame:DeckLook['frame']){
  return frame==='profile'?{}:{variant:'C' as const,material:frame}
}
