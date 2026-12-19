export const exitNames={embers:'Искры',fold:'Сжатие',fade:'Растворение',off:'Мгновенно'}
export type CardExit=keyof typeof exitNames
export function validCardExit(value:unknown):value is CardExit{
  return typeof value==='string'&&Object.hasOwn(exitNames,value)
}
