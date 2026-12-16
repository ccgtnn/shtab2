import {markPicker} from './markPicker.ts'
import {isMark} from '../scene/creature/marks.ts'
import {ranges} from '../ranges.ts'
import {choices,groups,type Settings} from './settings.ts'
import {sections,type Section,type Key} from './sections.ts'
import {isEffect} from './effectControls.ts'
import type {PreviewState as State} from '../scene/creature/veil.ts'
import {shieldState} from '../scene/creature/silence.ts'

type Form={
  current:()=>Settings,mixed:(k:Key)=>boolean,change:(k:Key,drag?:boolean)=>void,
  showAura:()=>void,reset:(keys:Key[])=>void,locked:()=>boolean,open:(page:Section)=>void,play:(key:State)=>void
}
const labels={auraColor:'Цвет',auraStyle:'Эффект',poisonIcon:'Иконка',rattleIcon:'Иконка',rebirthIcon:'Иконка',poisonColor:'Цвет',rattleColor:'Цвет',rebirthColor:'Цвет',poisonStyle:'Оправа',rattleStyle:'Оправа',rebirthStyle:'Оправа',cloakStyle:'Покров',legend:'Редкость',divineMotion:'Движение сферы',dropMotion:'Движение капли',divineStyle:'Сфера щита',bleedStyle:'Капля',silence:'Цепи',finish:'Фактура',taunt:'Провокация',tauntStyle:'Форма щита',legendStyle:'Оформление',face:'Портрет',side:'Сторона',frame:'Рамка',shape:'Форма',style:'Медальоны',state:'Состояние'}
const options={...choices,legend:{normal:'Обычное',rare:'Легендарное'}}
const checks={dropPulse:'Пульсация',legendAnimate:'Блик на рамке',orbit:'Эффект «Орбита»'}
const actions={cloak:'Вход и выход',bleed:'Импульс',freeze:'Расколоть',barrier:'Снять',divine:'Разрушить'}
const numeric=Object.values(groups).flat()
function list(form:Form,box:HTMLElement,k:keyof typeof options){
  const label=document.createElement('label')
  const select=document.createElement('select')
  label.append(labels[k],select)
  box.append(label)
  for(const [id,title] of Object.entries(options[k]))select.add(new Option(title,id))
  select.add(Object.assign(new Option('Разные',''),{disabled:true}))
  select.onchange=()=>{
    Object.assign(form.current(),{[k]:k==='legend'?select.value==='rare':select.value})
    form.change(k)
  }
  return ()=>{
    const s=form.current()
    select.value=form.mixed(k)?'':k==='legend'?(s.legend?'rare':'normal'):s[k]
    label.hidden=k==='side'&&form.locked()
  }
}
function field(form:Form,box:HTMLElement,k:Key){
  const picker=markPicker(box,k,form)
  if(picker)return picker
  if(Object.hasOwn(options,k))return list(form,box,k as keyof typeof options)
  const label=document.createElement('label')
  const input=document.createElement('input')
  if(k==='dropPulse'||k==='legendAnimate'||k==='orbit'){
    input.type='checkbox'
    label.append(checks[k],input)
    box.append(label)
    input.onchange=()=>{form.current()[k]=input.checked;form.change(k)}
    return ()=>{input.checked=form.current()[k];input.indeterminate=form.mixed(k)}
  }
  const [key,name,min,max]=numeric.find(([id])=>id===k)!
  if(max===999||key==='bleedRounds'){
    Object.assign(input,{type:'number',min,max,inputMode:'numeric',placeholder:'Разные'})
    label.append(name,input)
    box.append(label)
    const update=()=>input.value=form.mixed(key)?'':String(form.current()[key])
    input.oninput=()=>{
      if(!input.validity.valid||!input.value)return
      form.current()[key]=input.valueAsNumber
      form.change(key,true)
    }
    input.onchange=update
    return update
  }
  const unit=['x','y','tx','ty','hx','hy','ax','ay','chainY','panX','panY','dropX','dropY','poisonY','rattleY','rebirthY'].includes(key)?'':'%'
  const [update]=ranges(box,[[key,name,min,max,1,unit]],form.current,()=>key!=='auraSpread'||form.current().auraStyle==='A'||form.mixed('auraStyle'))
  const row=box.lastElementChild!
  row.addEventListener('input',()=>form.change(key,true))
  return ()=>{update();if(form.mixed(key))row.querySelector('span')!.textContent='Разн.'}
}
function hint(page:Section,s:Settings){
  if(page==='aura'){
    if(!s.aura)return 'Включите «Ауру» над портретом. По умолчанию источник — средний союзник.'
    if(s.silence!=='off')return 'Безмолвие подавляет ауру этого существа.'
    return 'Аура видна только у источника. Выберите бойца на поле, чтобы настроить его отдельно.'
  }
  if(page==='taunts'||page==='silence'){
    if(s.taunt==='none')return page==='silence'?(s.silence==='off'?'Выберите цепи, чтобы включить безмолвие.':'Цепи наложены. Провокации нет.'):'Включите провокацию, чтобы увидеть щит.'
    if(s.taunt==='suppressed')return 'Провокация снята вручную. Щит полупрозрачный.'
    if(shieldState(s)==='suppressed')return 'Безмолвие подавляет провокацию. Снимите цепи, чтобы увидеть фактуру.'
    return s.finish==='plain'?'Провокация активна. У гладкого щита нет рельефа.':'Провокация активна.'
  }
  if(page==='rarity'&&!s.legend)return 'Золотая оправа видна у легендарных существ.'
  if(page==='frames')return 'Пропорции меняются у овала и карты. Движение доступно у рамки VoidBreakers.'
  if(isMark(page)){
    if(!s[page])return 'Включите знак над портретом.'
    return s.silence==='off'?'Знаки внизу подстраиваются под свободное место между характеристиками.':'Безмолвие подавляет способность. Снимите цепи для полного цвета.'
  }
  if(isEffect(page)&&!s[page])return 'Эффект выключен. Включите его над портретом.'
  if(page==='portrait'&&s.state==='tired')return 'В ход призыва существо обычно не атакует.'
  return ''
}
export function controls(form:Form){
  const selector=document.querySelector<HTMLSelectElement>('#section')!
  const root=document.querySelector<HTMLElement>('#fields')!
  const note=document.querySelector<HTMLElement>('#note')!
  let last:Section|undefined
  let updates:(()=>void)[]=[]
  for(const [key,{title}] of Object.entries(sections))selector.add(new Option(title,key))
  selector.onchange=()=>form.open(selector.value as Section)
  return (page:Section)=>{
    if(page!==last){
      selector.value=page
      root.replaceChildren()
      updates=[]
      for(const key of sections[page].keys){
        if(key==='aura'){
          const demo=document.createElement('button')
          demo.textContent='Показать на поле'
          demo.onclick=()=>form.showAura()
          root.append(demo)
        }else if(isMark(key)){
          const title=document.createElement('strong')
          title.textContent='Иконка'
          root.append(title)
        }else if(isEffect(key)){
          const demo=document.createElement('button')
          demo.textContent=actions[key]+' · демо'
          demo.onclick=()=>form.play(key)
          root.append(demo)
        }else updates.push(field(form,root,key))
        root.lastElementChild!.setAttribute('data-key',key)
      }
      document.querySelector<HTMLButtonElement>('#groupReset')!.onclick=()=>form.reset(sections[page].keys)
      last=page
      document.querySelector('body>details')!.scrollTop=0
    }
    updates.forEach(update=>update())
    note.textContent=sections[page].keys.some(form.mixed)||((page==='silence'||page==='taunts')&&(form.mixed('taunt')||form.mixed('silence')))?
      'Значения различаются. Изменение применяется ко всему полю.':hint(page,form.current())
    note.hidden=!note.textContent
  }
}
