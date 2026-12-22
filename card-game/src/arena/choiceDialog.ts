import type {Match} from './match.ts'
import type {Art} from './assets.ts'
import type {Offer} from './cardChoice.ts'
import {cardText} from './inspect.ts'
import './choiceDialog.css'

export function choiceDialog(g:Match,art:Art,update:()=>void){
  const dialog=document.createElement('dialog')
  dialog.id='cardChoice'
  dialog.setAttribute('aria-labelledby','choiceTitle')
  dialog.oncancel=e=>e.preventDefault()
  document.body.append(dialog)
  let current:Offer|undefined
  return ()=>{
    const q=g.decisions.pending
    if(current===q)return
    current=q
    dialog.close()
    dialog.replaceChildren()
    if(!q)return
    dialog.innerHTML=`<strong id="choiceTitle" tabindex="-1" autofocus></strong><p></p><div class="offers"></div>
      <div class="detail" aria-live="polite"></div>
      <div class="answers"><button class="skip"></button><button class="confirm"></button></div>`
    const list=dialog.querySelector('.offers')!
    const detail=dialog.querySelector('.detail')!
    const confirm=dialog.querySelector<HTMLButtonElement>('.confirm')!
    const skip=dialog.querySelector<HTMLButtonElement>('.skip')!
    const top=q.bottom
    dialog.querySelector('strong')!.textContent=q.confirmation?.title??(top?'Верхняя карта колоды':q.cards.length===1?q.cards[0].name:'Выберите карту')
    dialog.querySelector('p')!.textContent=q.description[0].toUpperCase()+q.description.slice(1)+(/[.!?]$/.test(q.description)?'':'.')
    if(top)dialog.querySelector('p')!.textContent=q.skip?'Оставить карту сверху или отправить вниз?':'Отправьте карту вниз колоды.'
    dialog.style.width=Math.min(1100,Math.max(560,212*q.cards.length))+'px'
    dialog.style.setProperty('--columns',String(Math.min(5,q.cards.length)))
    function answer(index:number|null){
      if(g.decisions.answer(q!,index))update()
    }
    let selected=-1
    confirm.textContent=q.action
    confirm.disabled=true
    confirm.onclick=()=>answer(selected)
    skip.hidden=!q.skip
    skip.textContent=q.skip??''
    skip.onclick=()=>answer(null)
    if(q.confirmation){
      list.remove()
      detail.textContent=q.confirmation.detail
      selected=0
      confirm.disabled=false
      dialog.showModal()
      return
    }
    q.cards.forEach((card,i)=>{
      const button=document.createElement('button')
      button.setAttribute('aria-label',card.name)
      button.setAttribute('aria-pressed','false')
      button.append(art.choiceSurface(card).preview())
      button.onclick=()=>{
        list.children[selected]?.setAttribute('aria-pressed','false')
        selected=i
        button.setAttribute('aria-pressed','true')
        detail.textContent=[card.name,cardText(card)].filter(Boolean).join(' · ')
        confirm.disabled=false
      }
      list.append(button)
      if(q.cards.length===1){
        button.click()
        button.disabled=true
        if(top){
          button.setAttribute('aria-label',detail.textContent??card.name)
          detail.remove()
        }
        button.onclick=null
      }
    })
    dialog.showModal()
  }
}
