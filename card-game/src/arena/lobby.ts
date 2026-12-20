import {factionNames} from '../domain/factions.ts'
import {heroFace} from '../shared/heroFace.ts'
import {portrait} from './portraits.ts'
import {deckPicker,type Pair} from './deckPicker.ts'
import type {Card} from '../domain/cards.ts'
import type {Art} from './assets.ts'

export function openLobby(panel:HTMLElement,library:readonly Card[]){
  const button=panel.querySelector<HTMLButtonElement>('#duel')!
  let play:(selection:Pair)=>void
  deckPicker(panel,{library},pair=>play(pair),(seat,choice)=>{
    const label=panel.querySelector('#deck'+(seat+1))!.closest('label')!
    const canvas=label.querySelector('canvas')!
    const key=heroFace({seat,faction:choice.faction??'neutral'},seat)
    label.querySelector('strong')!.textContent=choice.faction?factionNames[choice.faction]:'Классика'
    canvas.dataset.face=key
    const c=canvas.getContext('2d')!
    c.clearRect(0,0,256,256)
    portrait(key).then(img=>{
      if(canvas.dataset.face!==key)return
      const size=Math.min(img.width,img.height)
      c.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,256,256)
    }).catch(()=>{/* Startup reports failures for required portraits. */})
  })
  button.textContent='Подготовка арены…'
  return (art:Art,begin:(selection:Pair)=>void,connect?:()=>void)=>{
    const ready=()=>{
      button.disabled=false
      button.textContent='Начать партию'
    }
    play=async pair=>{
      connect?.()
      const controls=panel.querySelectorAll<HTMLInputElement|HTMLSelectElement>('select,input')
      controls.forEach(el=>el.disabled=true)
      button.disabled=true
      button.textContent='Загрузка карт…'
      let failed=false
      try{
        await art.prepare(pair.decks.flatMap(d=>d.cards),library,(n,total)=>{
          if(!failed)button.textContent='Загрузка карт · '+n+' / '+total
        })
      }catch(error){
        failed=true
        console.error(error)
        button.textContent='Повторить загрузку карт'
        button.disabled=false
        return
      }finally{controls.forEach(el=>el.disabled=false)}
      ready()
      begin(pair)
    }
    ready()
  }
}
