import {insertStep,moveStep,removeStep} from './stepOrder.ts'
import {priceChange} from './priceFields.ts'
import {scoped,scopes,available,validOperations,type Sequence,type Operation,type Source} from '../domain/effects/sequence.ts'
import {operationText} from '../domain/effects/sequenceText.ts'
import {changeTarget,filterFields} from './targetFilters.ts'
import type {Controls} from './recipeControls.ts'

function amountFields(ui:Controls,s:Operation,values:Partial<Record<Source,string>>){
  if(s.op==='shield')return
  const amount=s.amount
  if(s.op==='returnHand'){
    priceChange(ui,typeof amount==='number'?amount:0,n=>s.amount=n)
    ui.note('Цена меняется только у возвращённой карты до розыгрыша. Если рука заполнена, карта теряется. Гибель не срабатывает.')
    return
  }
  if(s.op!=='draw')ui.pick('Величина',{constant:'Число',...values},typeof amount==='number'?'constant':amount.from,v=>{
    if(v==='constant')s.amount=1
    else s.amount={...(typeof amount==='number'?{factor:1}:amount),from:v as Source}
  })
  if(typeof amount==='number'){
    ui.number(s.op==='draw'?'Количество карт':'Значение',amount,n=>s.amount=n)
  }else{
    ui.number('Множитель',amount.factor,n=>amount.factor=n)
    ui.number('Предел · 0 без ограничения',amount.cap??0,n=>{
      if(n)amount.cap=n
      else delete amount.cap
    },0)
    if(amount.from==='previous')ui.note('Если предыдущий шаг пропущен, его результат равен 0.')
  }
}
export function sequenceFields(ui:Controls,seq:Sequence){
  const {steps,target}=seq
  const targets={free:'Без выбора',chosenUnit:'Существо',chosenCharacter:'Персонаж, включая героя'}
  const choices=Object.fromEntries(Object.entries(targets).filter(([v])=>validOperations(v as Sequence['target'],steps)))
  ui.pick('Общая цель',choices,target,v=>{
    changeTarget(seq,v as Sequence['target'])
    if(v==='free')delete seq.filter
  })
  if(target!=='free')filterFields(ui,seq)
  ui.note(target==='free'?'Для направленных действий выберите общую цель.':'Все направленные действия используют одну цель. Условия проверяются перед каждым шагом.')
  function insert(i:number,op:Operation['op']){
    const step:Operation={op,amount:op==='returnHand'?0:1,...(scoped(op)&&target==='free'?{scope:'enemies' as const}:{})}
    if(insertStep(seq,i,step))ui.reveal('step'+i)
  }
  steps.forEach((s,i)=>{
    const {ops,values,checks}=available(target,i)
    const depends=s.when==='positive'||typeof s.amount!=='number'&&s.amount.from==='previous'
    const detail=ui.group('step'+i,()=>operationText(s,steps[i-1]),steps.length===1,()=>{
      if(depends)ui.note(()=>'Зависит от шага '+i+' · '+operationText(steps[i-1],steps[i-2]))
      ui.pick('Действие',ops,s.op,v=>{
        if(s.op==='returnHand')s.amount=1
        if(v==='shield')s.amount=1
        if(v==='returnHand')s.amount=0
        s.op=v as Operation['op']
        if(!scoped(s.op))delete s.scope
        else if(target==='free')s.scope='enemies'
        if(s.op==='draw'&&typeof s.amount!=='number')s.amount=1
      })
      if(scoped(s.op))ui.pick('Получатели',target==='free'?{enemies:scopes.enemies}:scopes,s.scope??'target',v=>s.scope=v as Operation['scope'])
      if(s.op==='burn')ui.note('Уровни складываются. В начале хода владельца цель получает урон по числу уровней и теряет один уровень. У героя нет соседей.')
      ui.pick('Выполнить',{always:'Всегда',...checks},s.when??'always',v=>{
        if(v==='always')delete s.when
        else s.when=v as Operation['when']
      })
      amountFields(ui,s,values)
      if(steps.slice(0,i).some(x=>x.op==='returnHand'&&!x.when)&&
        (s.op==='attack'||s.op==='shield'||s.op==='returnHand'||s.op==='heal'||s.op==='health'||scoped(s.op)&&s.scope!=='enemies'))
        ui.note('После возврата выбранной цели на поле уже нет. Этот шаг будет пропущен.')
      const move=(by:-1|1)=>moveStep(seq,i,by,false)?()=>{
        moveStep(seq,i,by)
        ui.reveal('step'+(i+by))
      }:undefined
      const canRemove=removeStep(seq,i,false)
      ui.tools(move(-1),canRemove?()=>{
        removeStep(seq,i)
        ui.reveal('step'+Math.min(i,steps.length-1))
      }:undefined,steps.length<8?()=>{
        if(insertStep(seq,i+1,s))ui.reveal('step'+(i+1))
      }:undefined,false,move(1))
      if(steps.length>1&&(!canRemove||i===1&&depends))ui.note('Шаг с зависимостью от предыдущего нельзя поставить первым.')
      if(i<steps.length-1&&steps.length<8)ui.pick('Вставить после шага '+(i+1),
        {'':'＋ Выбрать действие',...available(target,i+1).ops},'',op=>insert(i+1,op as Operation['op']))
    },s)
    const badge=document.createElement('b')
    badge.textContent=String(i+1)
    detail.querySelector('summary')!.prepend(badge,' ')
    detail.classList.add('chainStep')
    if(depends)detail.classList.add('linkedStep')
  })
  if(steps.length<8)ui.pick('Добавить шаг',{'':'＋ Выбрать действие',...available(target,steps.length).ops},'',
    op=>insert(steps.length,op as Operation['op']))
  else ui.note('В последовательности уже 8 действий.')
}
