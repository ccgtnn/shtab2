import {choiceModes,newChoice,type CardChoice} from '../domain/effects/cardChoice.ts'
import {copyFields} from './copyFields.ts'
import type {Controls} from './recipeControls.ts'

export function choiceFields(ui:Controls,s:CardChoice,replace:(next:CardChoice)=>void){
  ui.pick('Действие игрока',choiceModes,s.mode,v=>replace(newChoice(v as CardChoice['mode'])))
  ui.pick('Можно отказаться',{no:'Нет, выбор обязателен',yes:'Да, можно пропустить'},s.optional?'yes':'no',v=>s.optional=v==='yes')
  if(s.mode==='copy')copyFields(ui,s.copy,true)
  else if(s.mode==='bottom')ui.note('Игрок видит верхнюю карту своей колоды. '+(s.optional?'Можно оставить её сверху или отправить вниз.':'После подтверждения она уйдёт вниз.'))
  else ui.note('Игрок выбирает карту в руке. После подтверждения она меняется местами со случайной картой колоды.')
}
