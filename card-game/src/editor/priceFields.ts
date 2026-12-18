import type {Effect} from '../domain/effects/model.ts'
import type {Controls} from './recipeControls.ts'
import {filters} from './targetFilters.ts'

export function priceChange(ui:Controls,delta:number,set:(delta:number)=>void){
  const mode=delta>0?'more':delta<0?'less':'same'
  ui.pick('Изменение стоимости',{same:'Без изменения',less:'Удешевить',more:'Удорожить'},mode,v=>{
    const value=Math.abs(delta)||1
    set(v==='same'?0:v==='less'?-value:value)
  })
  if(delta)ui.number('На сколько маны',Math.abs(delta),n=>set(Math.sign(delta)*n))
}

export function priceFields(ui:Controls,effect:Effect){
  ui.group('price','Стоимость по условию'+(effect.price?' · активно':''),!!effect.price,()=>{
    priceChange(ui,effect.price?.delta??0,delta=>{
      if(!delta)delete effect.price
      else effect.price={delta,test:effect.price?.test??{side:'enemy',health:'any'}}
    })
    if(!effect.price)return
    ui.note('Пока на поле есть подходящий персонаж, цена меняется один раз. Минимум — 0 маны. Тип и атака исключают героев.')
    filters(ui,effect.price.test,'chosenUnit',()=>{})
  })
}
