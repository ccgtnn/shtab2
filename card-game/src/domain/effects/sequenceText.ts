import {priceText} from './price.ts'
import {drawText} from './drawText.ts'
import {conditionText} from './filters.ts'
import {guards,sources,type Sequence,type Operation} from './sequence.ts'

const lower=(s:string)=>s.charAt(0).toLowerCase()+s.slice(1)
const upper=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1)
const results:Record<Operation['op'],string>={
  setPower:'установленная атака',unitBuff:'размер усиления',
  attack:'прибавка к атаке',shield:'число выданных щитов',
  returnHand:'число возвращённых карт',burn:'число наложенных уровней',extinguish:'число снятых уровней',spend:'потраченная броня',armor:'полученная броня',draw:'число взятых карт',health:'прибавка к здоровью',
  heal:'восстановленное здоровье',restore:'восстановленное здоровье',allies:'сумма лечения',
  damage:'потерянное целью здоровье',area:'суммарная потеря здоровья'
}
export function operationText(s:Operation,previous?:Operation,bonus=0){
  const a=s.amount
  const result=previous?.op==='damage'&&previous.scope&&previous.scope!=='target'?'area':previous?.op
  const base=typeof a==='number'?String(a):a.from==='previous'&&result?results[result]:lower(sources[a.from])
  const n=typeof a==='number'?String(a+(['damage','area'].includes(s.op)?bonus:0)):
    base+(a.factor===1?'':' × '+a.factor)+(a.cap?' (макс. '+a.cap+')':'')+
    (bonus&&['damage','area'].includes(s.op)?' + '+bonus:'')
  const simple=typeof a!=='number'&&a.factor===1&&!a.cap
  const recipient=s.scope==='enemies'?'всем вражеским существам':s.scope==='neighbors'?'соседям цели':'цели'
  const level=typeof a!=='number'?'уровней':a%10===1&&a!==11?'уровень':[2,3,4].includes(a%10)&&![12,13,14].includes(a)?'уровня':'уровней'
  const burn=typeof a==='number'?'добавьте '+recipient+' '+n+' '+level+' горения':
    'добавьте '+recipient+' уровни горения в количестве '+n
  const extinguish=simple&&a.from==='burn'&&recipient==='цели'?'снимите с цели все уровни горения':
    'снимите до '+n+' '+level+' горения '+(s.scope==='enemies'?'со всех вражеских существ':s.scope==='neighbors'?'с соседей цели':'с цели')
  const text=typeof a==='number'?{
    setPower:'измените атаку цели на '+n,unitBuff:'если это существо, дайте ему +'+n+'/+'+n,
    attack:'дайте цели +'+n+' к атаке',shield:'дайте цели божественный щит',
    returnHand:'верните его в руку игрока, который им управляет'+(a?'. В руке оно '+priceText(a):''),
    burn,extinguish,damage:'нанесите '+recipient+' '+n+' урона',area:'нанесите всем существам '+n+' урона',
    spend:'потратьте до '+n+' брони',armor:'получите '+n+' брони',
    draw:drawText({action:'draw',target:'deck',amount:a}),
    health:'дайте цели +'+n+' здоровья',heal:'восстановите цели '+n+' здоровья',
    restore:'восстановите герою '+n+' здоровья',allies:'восстановите всем выжившим союзным существам '+n+' здоровья'
  }[s.op]:{
    setPower:'установите атаку цели — '+n,unitBuff:'если это существо, увеличьте его атаку и здоровье на '+n,
    attack:'прибавка к атаке — '+n,shield:'',returnHand:'',burn,extinguish,damage:a.from==='previous'&&previous?.op==='extinguish'&&!bonus&&!a.cap?
      'нанесите '+recipient+' '+a.factor+' урона за каждый снятый уровень':
      simple&&a.from==='previous'&&previous?.op==='spend'&&!bonus&&recipient==='цели'?
      'нанесите цели столько урона, сколько брони потрачено':'урон '+recipient+' — '+n,
    area:'урон всем существам — '+n,spend:'предел расхода брони — '+n,armor:'прибавка брони — '+n,
    draw:'',health:simple&&a.from==='max'?'увеличьте текущее и максимальное здоровье цели на её прежний максимум':
      simple&&a.from==='base'?'увеличьте текущее и максимальное здоровье цели на величину базового':'прибавка здоровья — '+n,
    heal:simple&&a.from==='missing'?'полностью исцелите цель':'лечение цели — '+n,
    restore:'лечение вашего героя — '+n,allies:'лечение всех выживших союзных существ — '+n
  }[s.op]
  return s.when?'Если '+lower(guards[s.when])+', '+text:upper(text)
}
export function sequenceText(s:Sequence,bonus=0){
  const aim=s.target==='free'?'':(s.target==='chosenUnit'?'Выберите существо':'Выберите персонажа')+
    (s.filter?' ('+conditionText(s.filter)+')':'')+'. '
  return aim+s.steps.map((x,i)=>operationText(x,s.steps[i-1],bonus)).join('. ')
}
