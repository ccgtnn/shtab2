export const modes={temporary:'Мана на этот ход',empty:'Пустые кристаллы',overflow:'При максимуме взять карты',choice:'Выбор между кристаллами и добором'}
export type Mana={action:'mana',target:'free',amount:number}&(
  {mode:'empty'|'temporary'}|{mode:'overflow'|'choice',draw:number})
export function validMana(s:Record<string,unknown>){
  const count=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>0&&v<=10
  return s.target==='free'&&count(s.amount)&&typeof s.mode==='string'&&Object.hasOwn(modes,s.mode)&&
    (s.mode==='overflow'||s.mode==='choice'?Object.keys(s).length===5&&count(s.draw):Object.keys(s).length===4)
}
export function manaText(s:Mana){
  if(s.mode==='temporary')return 'получите '+s.amount+' ед. маны на этот ход'
  const gain='получите '+s.amount+' '+(s.amount===1?'пустой кристалл':s.amount<5?'пустых кристалла':'пустых кристаллов')+' маны'
  if(!('draw' in s))return gain
  const draw='возьмите '+(s.draw===1?'карту':s.draw+(s.draw<5?' карты':' карт'))
  return s.mode==='choice'?'выберите одно — '+gain+' или '+draw:gain+'. Если уже достигнут максимум, '+draw
}
