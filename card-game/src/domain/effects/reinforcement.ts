// Mechanics have stable keys independent of card IDs, translations and local copies.
export const traits={
  boarding:'После атаки вашего героя призовите двух пиратов Гончих 1/1 с натиском.',
  pack:'Имеет +2 к атаке, пока у вас есть другой зверь.',
  awaken:'Имеет +4/+4, пока у вас есть не менее 8 кристаллов маны.'
}
export const modes={
  siege:['enter','free','можете потратить 5 брони, чтобы получить +5 к атаке и натиск'],
  frostArmor:['enter','free','получите 2 брони за каждого замороженного противника'],
  ignite:['spellCast','free','наложите 1 уровень горения на случайного противника'],
  weaken:['play','chosenUnit','навсегда уменьшите атаку вражеского существа на 3, но не ниже 0'],
  revenge:['play','chosenCharacter','выберите противника и уничтожьте союзное существо, чтобы нанести выбранному противнику урон в размере атаки жертвы'],
  trophy:['turnEnd','free','отметьте случайное неотмеченное вражеское существо'],
  flank:['enter','free','дайте соседним союзным существам божественный щит'],
  infect:['play','chosenUnit','при гибели выбранного существа призовите двух спор 1/1 на вашу сторону поля'],
  absorb:['enter','free','уничтожьте все ваши споры и получите +2/+2 за каждую'],
  forge:['enter','free','дайте вашему оружию +1 к атаке и +1 к прочности'],
  dance:['play','chosenUnit','дайте союзному существу +2 к атаке до конца хода. Серия приёмов — вместо этого дайте +4'],
  dispel:['enter','free','уничтожьте случайный секрет противника'],
  shatter:['enter','chosenCharacter','уничтожьте до 10 брони выбранного противника'],
  swap:['enter','chosenUnit','поменяйте местами атаку и здоровье выбранного существа'],
  fill:['enter','free','заполните руку случайными существами с атакой 1']
} as const
export type Mode=keyof typeof modes
export type Special={action:'reinforce',mode:Mode,target:typeof modes[Mode][1],amount?:never}
export function special(mode:Mode):Special{return {action:'reinforce',mode,target:modes[mode][1]}}
