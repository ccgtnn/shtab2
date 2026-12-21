import {validFactionFields,factionFilters,bonusText,type FactionFilter,type HistoryBonus} from './factionFilter.ts'
import type {Card} from '../cards.ts'
import {priceText,validDelta} from './price.ts'

export const copyLabel='Получить копии карт'
export const copySources={hand:'Рука',deck:'Колода',history:'История розыгрышей',catalog:'Каталог карт'}
export const copyOrders={random:'Случайные',latest:'Последние разыгранные',top:'Сверху колоды'}
export type CopyCards={
  action:'copyCards',target:'free',from:keyof typeof copySources,side:'ally'|'enemy',order:keyof typeof copyOrders,
  amount:number,copies:number,repeat?:true,faction?:FactionFilter,bonus?:HistoryBonus,kind?:Card['kind'],minCost?:number,maxCost?:number,delta?:number,fixed?:number
}
export type PlayedCard={hidden?:true,owner:number,card:Card,unit?:number}
export function newCopy():CopyCards{
  return {action:'copyCards',target:'free',from:'hand',side:'enemy',order:'random',amount:1,copies:1}
}
export function validCopy(s:Record<string,unknown>){
  const integer=(v:unknown,min=0)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=10
  if('repeat' in s&&(s.repeat!==true||s.from!=='catalog'))return false
  return Object.keys(s).every(k=>['action','target','from','side','order','amount','copies','repeat','kind','minCost','maxCost','delta','fixed','faction','bonus'].includes(k))&&
    validFactionFields(s)&&s.target==='free'&&(s.side==='ally'||s.side==='enemy')&&typeof s.from==='string'&&Object.hasOwn(copySources,s.from)&&(s.from!=='catalog'||s.side==='ally'&&s.order==='random')&&
    (s.order==='random'||s.order==='latest'&&s.from==='history'||s.order==='top'&&s.from==='deck')&&
    integer(s.amount,1)&&integer(s.copies,1)&&(!('kind' in s)||s.kind==='spell'||s.kind==='creature'||s.kind==='weapon')&&
    (!('minCost' in s)||integer(s.minCost))&&(!('maxCost' in s)||integer(s.maxCost))&&Number(s.minCost??0)<=Number(s.maxCost??10)&&
    (!('delta' in s)||validDelta(s.delta)&&!('fixed' in s))&&(!('fixed' in s)||integer(s.fixed))
}
export function copyMatches(s:CopyCards,c:Card){
  return (!s.kind||c.kind===s.kind)&&(s.minCost===undefined||c.cost>=s.minCost)&&(s.maxCost===undefined||c.cost<=s.maxCost)
}
export function copyText(s:CopyCards){
  const one=s.amount===1,enemy=s.side==='enemy'
  const count=one?'':s.amount+' '
  const order=s.order==='random'?one?'случайной ':'случайных ':s.order==='latest'?one?'последней ':'последних ':one?'верхней ':'верхних '
  const source=s.from==='history'?(one?'разыгранной ':'разыгранных ')+(enemy?'противником ':'вами '):''
  const zone=s.from==='catalog'?' из каталога':s.from==='hand'?enemy?' из руки противника':' из своей руки':s.from==='deck'?enemy?' из колоды противника':' из своей колоды':''
  const limits=[s.faction?factionFilters[s.faction]:'',s.kind==='spell'?'только заклинания':s.kind==='creature'?'только существа':s.kind==='weapon'?'только оружие':'',
    s.minCost!==undefined?'от '+s.minCost+' маны':'',s.maxCost!==undefined?'до '+s.maxCost+' маны':''].filter(Boolean)
  const copies=s.copies===1?one?'копию':'копии':(one?'':'по ')+s.copies+(s.copies<5?' копии':' копий')
  const price=s.fixed!==undefined?'стоит '+s.fixed+' ед. маны':priceText(s.delta??0)
  if(s.repeat&&s.amount===10&&s.copies===1&&!s.bonus){
    const what=s.kind==='creature'?'существами':s.kind==='spell'?'заклинаниями':s.kind==='weapon'?'картами оружия':'картами'
    const rest=[s.faction?factionFilters[s.faction]:'',
      s.minCost!==undefined?'от '+s.minCost+' маны':'',s.maxCost!==undefined?'до '+s.maxCost+' маны':''].filter(Boolean)
    return 'заполните руку случайными '+what+' из коллекции'+(rest.length?' ('+rest.join(', ')+')':'')+
      (price?'. Каждая полученная карта '+price:'')
  }
  return 'получите '+copies+' '+count+order+source+(one?'карты':'карт')+zone+(limits.length?' ('+limits.join(', ')+')':'')+(s.repeat?' с повторами':'')+
    (price?'. '+(one&&s.copies===1?'Копия':'Каждая копия')+' '+price:'')+bonusText(s.bonus,!one)
}
