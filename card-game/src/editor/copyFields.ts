import {factionFilters,type FactionFilter} from '../domain/effects/factionFilter.ts'
import {copyOrders,copySources,type CopyCards} from '../domain/effects/cardCopy.ts'
import {costRange,priceChange} from './priceFields.ts'
import type {Controls} from './recipeControls.ts'

export function copyFields(ui:Controls,s:CopyCards,manual=false){
  ui.pick('Источник карт',copySources,s.from,v=>{
    if(v!=='catalog')delete s.repeat
    s.from=v as CopyCards['from']
    if(s.from==='catalog')s.side='ally'
    s.order=s.from==='history'?'latest':'random'
  })
  if(s.from==='catalog')ui.note('Готовые карты выпуска и сохранённые авторские карты. Колоды игроков не меняются.')
  else ui.pick('Чьи карты',{ally:'Свои',enemy:'Противника'},s.side,v=>s.side=v as CopyCards['side'])
  const {random,latest,top}=copyOrders
  if(s.from==='deck'||s.from==='history')ui.pick('Как выбрать',s.from==='deck'?{random,top}:{random,latest},s.order,v=>s.order=v as CopyCards['order'])
  ui.number(manual?'Максимум вариантов':'Сколько карт выбрать',s.amount,n=>s.amount=n,1,10)
  ui.number(manual?'Копий выбранной карты':'Копий каждой карты',s.copies,n=>s.copies=n,1,10)
  if(!manual&&s.from==='catalog')ui.checks([{label:'Независимый выбор с повторами',active:!!s.repeat,toggle:()=>{
    if(s.repeat)delete s.repeat
    else s.repeat=true
  }}])
  if(manual)ui.note('Игрок выбирает одну из показанных карт. Оригинал остаётся на месте.')
  else if(s.repeat)ui.note('Каждый выбор заново использует весь каталог. При заполнении руки выбор останавливается.')
  else ui.note(()=>s.amount*s.copies>10?'В руке помещается до 10 карт. Лишние копии не создаются.':
    (s.from==='hand'?'Случайный выбор. ':'')+'Каждая карта выбирается один раз. Оригиналы остаются на месте.')
  const filtered=!!s.faction||!!s.kind||s.minCost!==undefined||s.maxCost!==undefined
  ui.group('copyFilter',filtered?'Отбор карт · активен':'Отбор карт',filtered,()=>{
    ui.pick('Вид карты',{any:'Любой',creature:'Существо',spell:'Заклинание',weapon:'Оружие'},s.kind??'any',v=>{
      if(v==='any')delete s.kind
      else s.kind=v as CopyCards['kind']
    })
    ui.pick('Фракция карт',{any:'Любая',...factionFilters},s.faction??'any',v=>{
      if(v==='any')delete s.faction
      else s.faction=v as FactionFilter
    })
    costRange(ui,s)
    ui.note('Сначала проверяется исходная стоимость карты, затем выбираются подходящие карты.')
    if(filtered)ui.button('Сбросить отбор',()=>{delete s.faction;delete s.kind;delete s.minCost;delete s.maxCost})
  })
  ui.group('copyHistory',s.bonus?'Бонус за розыгрыши · активен':'Бонус за розыгрыши',!!s.bonus,()=>{
    ui.pick('Ранее разыграны',{off:'Без условия',...factionFilters},s.bonus?.faction??'off',v=>{
      if(v==='off')delete s.bonus
      else s.bonus={minimum:1,extra:1,...s.bonus,faction:v as FactionFilter}
    })
    const b=s.bonus
    if(b){
      ui.number('Минимум розыгрышей',b.minimum,n=>b.minimum=n,1,99)
      ui.number('Дополнительных копий',b.extra,n=>b.extra=n,1,9)
      ui.note('Учитываются ваши предыдущие розыгрыши за партию. Бонус применяется к каждой выбранной карте.')
    }
  })
  if(s.faction||s.bonus)ui.note('Своя фракция определяется по большинству в исходной колоде. Нейтральные карты не считаются чужими.')
  ui.pick('Цена копии',{normal:'Обычная с учётом эффектов',fixed:'Фиксированная'},s.fixed===undefined?'normal':'fixed',v=>{
    if(v==='fixed'){delete s.delta;s.fixed=0}
    else delete s.fixed
  })
  if(s.fixed!==undefined)ui.number('Стоимость копии',s.fixed,n=>s.fixed=n,0,10)
  else priceChange(ui,s.delta??0,n=>{if(n)s.delta=n;else delete s.delta})
  ui.note('Изменение стоимости действует только в руке получателя.')
}
