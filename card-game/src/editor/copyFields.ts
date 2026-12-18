import {copyOrders,copySources,type CopyCards} from '../domain/effects/cardCopy.ts'
import {costRange,priceChange} from './priceFields.ts'
import type {Controls} from './recipeControls.ts'

export function copyFields(ui:Controls,s:CopyCards,manual=false){
  ui.pick('Источник карт',copySources,s.from,v=>{
    s.from=v as CopyCards['from']
    s.order=s.from==='history'?'latest':'random'
  })
  ui.pick('Чьи карты',{ally:'Свои',enemy:'Противника'},s.side,v=>s.side=v as CopyCards['side'])
  const {random,latest,top}=copyOrders
  if(s.from!=='hand')ui.pick('Как выбрать',s.from==='deck'?{random,top}:{random,latest},s.order,v=>s.order=v as CopyCards['order'])
  ui.number(manual?'Максимум вариантов':'Сколько карт выбрать',s.amount,n=>s.amount=n,1,10)
  ui.number(manual?'Копий выбранной карты':'Копий каждой карты',s.copies,n=>s.copies=n,1,10)
  if(manual)ui.note('Игрок выбирает одну из показанных карт. Оригинал остаётся на месте.')
  else ui.note(()=>s.amount*s.copies>10?'В руке помещается до 10 карт. Лишние копии не создаются.':
    (s.from==='hand'?'Случайный выбор. ':'')+'Каждая карта выбирается один раз. Оригиналы остаются на месте.')
  const filtered=!!s.kind||s.minCost!==undefined||s.maxCost!==undefined
  ui.group('copyFilter',filtered?'Отбор карт · активен':'Отбор карт',filtered,()=>{
    ui.pick('Вид карты',{any:'Любой',creature:'Существо',spell:'Заклинание'},s.kind??'any',v=>{
      if(v==='any')delete s.kind
      else s.kind=v as CopyCards['kind']
    })
    costRange(ui,s)
    ui.note('Сначала проверяется исходная стоимость карты, затем выбираются подходящие карты.')
    if(filtered)ui.button('Сбросить отбор',()=>{delete s.kind;delete s.minCost;delete s.maxCost})
  })
  ui.pick('Цена копии',{normal:'Обычная с учётом эффектов',fixed:'Фиксированная'},s.fixed===undefined?'normal':'fixed',v=>{
    if(v==='fixed'){delete s.delta;s.fixed=0}
    else delete s.fixed
  })
  if(s.fixed!==undefined)ui.number('Стоимость копии',s.fixed,n=>s.fixed=n,0,10)
  else priceChange(ui,s.delta??0,n=>{if(n)s.delta=n;else delete s.delta})
  ui.note('Изменение стоимости действует только в руке получателя.')
}
