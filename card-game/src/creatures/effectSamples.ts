import {choices,type Settings} from './settings.ts'
import type {State} from '../scene/states/model.ts'

export function effectSamples(source:Settings,key:State){
  const base={...source}
  if(key==='bleed'||key==='divine'){
    const style=key==='bleed'?'bleedStyle':'divineStyle'
    const motion=key==='bleed'?'dropMotion':'divineMotion'
    return [
      ...Object.entries(choices[style]).map(([id,title])=>({
        s:{...base,[style]:id},label:id+' · '+title})),
      ...Object.entries(choices[motion]).map(([id,title],i)=>({
        s:{...base,[motion]:id},label:(i+1)+' · '+title}))
    ]
  }
  return [
    ...[40,70,100].map(value=>({s:{...base,[key+'Power']:value},label:'Сила · '+value+'%'})),
    ...[0,100,200].map(value=>({s:{...base,[key+'Speed']:value},label:'Темп · '+value+'%'}))
  ]
}
