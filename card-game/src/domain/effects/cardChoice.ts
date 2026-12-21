import {factionFilters,bonusText} from './factionFilter.ts'
import {newCopy,validCopy,type CopyCards} from './cardCopy.ts'
import {priceText} from './price.ts'

export const choiceLabel='Выбор игрока'
export const choiceModes={copy:'Получить копию',bottom:'Посмотреть верхнюю карту',exchange:'Обменять карту из руки'}
export type CardChoice={action:'chooseCard',target:'free',optional:boolean,amount?:never}&(
  {mode:'copy',copy:CopyCards}|{mode:'bottom'}|{mode:'exchange'})
export function newChoice(mode:CardChoice['mode']='copy'):CardChoice{
  const base={action:'chooseCard' as const,target:'free' as const,optional:mode!=='copy'}
  return mode==='copy'?{...base,mode,copy:{...newCopy(),amount:10}}:{...base,mode}
}
export function validChoice(s:Record<string,unknown>){
  if(s.target!=='free'||typeof s.optional!=='boolean')return false
  if(s.mode!=='copy')return (s.mode==='bottom'||s.mode==='exchange')&&Object.keys(s).length===4
  const c=s.copy
  return Object.keys(s).length===5&&!!c&&typeof c==='object'&&!Array.isArray(c)&&
    'action' in c&&c.action==='copyCards'&&!('repeat' in c)&&validCopy(c)
}

export function choiceText(s:CardChoice){
  if(s.mode==='bottom')return 'посмотрите верхнюю карту своей колоды. '+(s.optional?'Можете отправить её вниз':'Отправьте её вниз')
  if(s.mode==='exchange')return (s.optional?'можете заменить':'замените')+' одну карту из руки случайной картой своей колоды'
  const c=s.copy
  const source=c.from==='catalog'?'каталога':c.from==='hand'?c.side==='enemy'?'руки противника':'своей руки':
    c.from==='deck'?c.side==='enemy'?'колоды противника':'своей колоды':
      c.side==='enemy'?'истории розыгрышей противника':'своей истории розыгрышей'
  const sample=c.amount===1?(c.order==='random'?'случайную':c.order==='top'?'верхнюю':'последнюю')+' карту':c.from==='hand'&&c.amount===10?'карты': 'до '+c.amount+' '+(c.order==='random'?'случайных':c.order==='top'?'верхних':'последних')+' карт'
  const filters=[c.faction?factionFilters[c.faction]:'',c.kind==='spell'?'заклинания':c.kind==='creature'?'существа':'',
    c.minCost!==undefined?'от '+c.minCost+' маны':'',c.maxCost!==undefined?'до '+c.maxCost+' маны':''].filter(Boolean)
  const price=c.fixed!==undefined?'стоит '+c.fixed+' ед. маны':priceText(c.delta??0)
  const copies=c.copies===1?'её копию':c.copies+' её'+(c.copies<5?' копии':' копий')
  return 'посмотрите '+sample+' из '+source+(filters.length?' ('+filters.join(', ')+')':'')+
    (s.optional?'. Можете выбрать одну карту и получить ':'. Выберите одну карту и получите ')+copies+
    (price?'. '+(c.copies===1?'Копия':'Каждая копия')+' '+price:'')+bonusText(c.bonus)
}
