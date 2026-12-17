import {groups,read,type Field,type Options,type Device} from './options.ts'
import {labels} from './aiming.ts'
import {preview} from './guide.ts'
const namesByField:Partial<Record<Field,readonly string[]>>={
  attackStyle:labels,spellStyle:labels,aimParticles:['Выкл.','Вкл.'],
  strikeMode:['Прямая','Дуговая','По стрелке'],strikeWeight:['Лёгкий','Средний','Тяжёлый']
}
type Group=keyof typeof groups
export function controls(panel:HTMLDialogElement,current:()=>Options,save:(field?:Field)=>void){
  const root=panel.querySelector<HTMLElement>('#controls')!
  const select=panel.querySelector<HTMLSelectElement>('#group')!
  let device:Device='desktop'
  let group:Group='Отряды'
  const rows=new Map<Field,{slider:HTMLInputElement,value:HTMLInputElement}>()
  const choices=new Map<Field,HTMLSelectElement>()
  const sample=document.createElement('canvas')
  sample.width=680;sample.height=240
  sample.setAttribute('aria-label','Стрелки атаки, урона и помощи')
  for(const title of Object.keys(groups))select.add(new Option(title,title))
  function sync(d:Device){
    device=d
    for(const [key,list] of choices)list.selectedIndex=current()[key]
    if(group==='Прицеливание')preview(sample,current(),device==='phone')
    for(const [key,{slider,value}] of rows){
      if(key==='strikeBend'){
        const disabled=current().strikeMode!==1
        slider.disabled=value.disabled=disabled
        slider.parentElement!.style.opacity=disabled?'.45':'1'
      }
      slider.value=String(current()[key])
      if(document.activeElement!==value)value.value=slider.value
    }
  }
  function build(){
    root.replaceChildren()
    rows.clear()
    choices.clear()
    if(group==='Прицеливание')root.append(sample)
    for(const [key,title,min,max] of groups[group]){
      if(key==='zig'&&device==='desktop')continue
      const row=document.createElement('div')
      row.className='adjustment'
      const label=document.createElement('label')
      label.htmlFor=key;label.textContent=title
      const names=namesByField[key]
      if(names){
        const list=document.createElement('select')
        list.id=key
        names.forEach((name,i)=>list.add(new Option(name,String(i))))
        list.onchange=()=>{current()[key]=list.selectedIndex;save(key)}
        choices.set(key,list)
        row.append(label,list)
        root.append(row)
        continue
      }
      const slider=document.createElement('input'),value=document.createElement('input')
      Object.assign(slider,{id:key,type:'range',min,max})
      Object.assign(value,{type:'number',min,max,step:1})
      value.setAttribute('aria-label',title+' · значение')
      const unit=document.createElement('small')
      unit.textContent=key==='aimBend'?'мс':['hand','back','ally','foe'].includes(key)?'':['cardGap','lineGap'].includes(key)?'px':'%'
      const change=(n:number)=>{
        current()[key]=n
        slider.value=value.value=String(n)
        save(key)
      }
      slider.oninput=()=>change(slider.valueAsNumber)
      value.oninput=()=>{if(value.value&&value.validity.valid)change(value.valueAsNumber)}
      value.onblur=()=>{value.value=slider.value}
      slider.onpointerdown=e=>{
        if(group==='Прицеливание')return
        slider.setPointerCapture(e.pointerId)
        row.classList.add('live');panel.classList.add('adjust')
      }
      slider.onlostpointercapture=()=>{
        row.classList.remove('live');panel.classList.remove('adjust')
      }
      row.append(label,slider,value,unit)
      root.append(row)
      rows.set(key,{slider,value})
    }
    sync(device)
  }
  select.onchange=()=>{group=select.value as Group;build()}
  panel.querySelector<HTMLButtonElement>('#groupReset')!.onclick=()=>{
    const base=read(null,device)
    let reset=false
    for(const [key] of groups[group]){
      if((key==='ally'||key==='foe'||key==='hand')&&current()[key]!==base[key])reset=true
      current()[key]=base[key]
    }
    save(reset?'ally':undefined)
  }
  return (d:Device)=>{if(device!==d||!rows.size){device=d;build()}else sync(d)}
}
