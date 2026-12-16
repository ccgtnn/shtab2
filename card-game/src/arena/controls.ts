import {groups,read,type Field,type Options,type Device} from './options.ts'
type Group=keyof typeof groups
export function controls(panel:HTMLDialogElement,current:()=>Options,save:()=>void){
  const root=panel.querySelector<HTMLElement>('#controls')!
  const select=panel.querySelector<HTMLSelectElement>('#group')!
  let device:Device='desktop'
  let group:Group='Отряды'
  const rows=new Map<Field,{slider:HTMLInputElement,value:HTMLInputElement}>()
  for(const title of Object.keys(groups))select.add(new Option(title,title))
  function sync(d:Device){
    device=d
    for(const [key,{slider,value}] of rows){
      slider.value=String(current()[key])
      if(document.activeElement!==value)value.value=slider.value
    }
  }
  function build(){
    root.replaceChildren()
    rows.clear()
    for(const [key,title,min,max] of groups[group]){
      if(key==='zig'&&device==='desktop')continue
      const row=document.createElement('div')
      row.className='adjustment'
      const label=document.createElement('label')
      label.htmlFor=key;label.textContent=title
      const slider=document.createElement('input'),value=document.createElement('input')
      Object.assign(slider,{id:key,type:'range',min,max})
      Object.assign(value,{type:'number',min,max,step:1})
      value.setAttribute('aria-label',title+' · значение')
      const unit=document.createElement('small')
      unit.textContent=['hand','back','ally','foe'].includes(key)?'':['cardGap','lineGap'].includes(key)?'px':'%'
      const change=(n:number)=>{
        current()[key]=n
        slider.value=value.value=String(n)
        save()
      }
      slider.oninput=()=>change(slider.valueAsNumber)
      value.oninput=()=>{if(value.value&&value.validity.valid)change(value.valueAsNumber)}
      value.onblur=()=>{value.value=slider.value}
      slider.onpointerdown=e=>{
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
    for(const [key] of groups[group])current()[key]=base[key]
    save()
  }
  return (d:Device)=>{if(device!==d||!rows.size){device=d;build()}else sync(d)}
}
