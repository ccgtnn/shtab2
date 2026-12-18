import type {DrawStep} from './model.ts'

export function drawText(s:DrawStep){
  const n=s.amount
  const noun=(one:string,few:string,many:string)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many
  return 'возьмите '+n+' '+(s.target==='spellDeck'?noun('заклинание','заклинания','заклинаний'):
    noun('карту','карты','карт')+(s.target==='expensiveDeck'?' стоимостью 5 или больше':''))
}
