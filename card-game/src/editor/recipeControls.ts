import {actionFields} from './actionFields.ts'
import {keywords} from '../domain/abilityBuilder.ts'
export function controls(panel:HTMLElement,refresh:()=>void,save:(group?:object)=>void){
  let parent=panel
  const notes:(()=>void)[]=[]
  let current='keywords'
  let jump:string|undefined
  const sections=new WeakMap<HTMLDetailsElement,object>()
  const openSteps=new WeakMap<object,boolean>()
  function page(key:string,title:string,count:number|(()=>number),hint:string,render:()=>void){
    let nav=panel.querySelector('nav')
    if(!nav){
      nav=document.createElement('nav')
      nav.setAttribute('aria-label','Разделы способностей')
      panel.append(nav)
    }
    const tab=document.createElement('button')
    const badge=document.createElement('b')
    tab.type='button'
    tab.dataset.page=key
    const updateCount=()=>{badge.textContent=String(typeof count==='function'?count():count)}
    updateCount()
    tab.dataset.title=title
    tab.append(title,badge)
    tab.setAttribute('aria-pressed',String(key===current))
    nav.append(tab)
    const body=document.createElement('article')
    body.oninput=updateCount
    body.hidden=key!==current
    body.dataset.page=key
    const heading=document.createElement('h3'),help=document.createElement('p')
    heading.textContent=title
    help.textContent=hint
    body.append(heading,help)
    panel.append(body)
    tab.onclick=()=>{
      current=key
      for(const node of panel.querySelectorAll<HTMLElement>('[data-page]')){
        if(node.tagName==='BUTTON')node.setAttribute('aria-pressed',String(node===tab))
        else node.hidden=node!==body
      }
      body.scrollTop=0
      const picker=panel.querySelector<HTMLSelectElement>('.pagePicker select')
      if(picker)picker.value=key
    }
    parent=body
    render()
    parent=panel
  }
  const expanded=new Map<string,boolean>()
  const groupKeys=new WeakMap<HTMLDetailsElement,string>()
  const occurrences=new Map<string,number>()
  function group(key:string,label:string|(()=>string),open:boolean,render:()=>void,identity?:object){
    const details=document.createElement('details')
    details.dataset.section=key
    const summary=document.createElement('summary')
    const text=document.createElement('span')
    summary.append(text)
    const caption=()=>{text.textContent=typeof label==='string'?label:label()}
    caption()
    details.oninput=caption
    const scope=(parent.closest('article')?.dataset.page??'spell')+'/'+key
    const n=occurrences.get(scope)??0
    occurrences.set(scope,n+1)
    const stateKey=scope+'/'+n
    groupKeys.set(details,stateKey)
    if(identity)sections.set(details,identity)
    details.open=(identity?openSteps.get(identity):undefined)??expanded.get(stateKey)??open
    if(identity)expanded.delete(stateKey)

    const previous=parent
    parent=document.createElement('div')
    details.append(summary,parent)
    previous.append(details)
    render()
    parent=previous
    return details
  }
  function row(label:string,field:HTMLElement){
    const line=document.createElement('label')
    field.setAttribute('aria-label',label)
    line.append(label,field)
    parent.append(line)
    return line
  }
  function title(text:string){
    const h=document.createElement('h3')
    h.textContent=text
    parent.append(h)
  }
  function pick(label:string,items:Record<string,string>,value:string,set:(value:string)=>void){
    const field=document.createElement('select')
    for(const [key,name] of Object.entries(items))field.add(new Option(name,key))
    field.value=value
    if(value==='')field.options[0].disabled=true
    field.disabled=field.length===1
    field.onchange=()=>{set(field.value);refresh()}
    row(label,field)
  }
  function checks(items:{label:string,active:boolean,toggle:()=>void}[]){
    const grid=document.createElement('fieldset')
    grid.className='traits'
    for(const item of items){
      const line=document.createElement('label'),input=document.createElement('input')
      input.type='checkbox'
      input.checked=item.active
      input.onchange=()=>{item.toggle();refresh()}
      line.append(input,item.label)
      grid.append(line)
    }
    parent.append(grid)
  }
  function button(label:string,run:()=>void,container=parent){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    b.onclick=()=>{run();refresh()}
    container.append(b)
    return b
  }
  function choices(label:string,items:Record<string,string>,value:string,set:(value:string)=>void){
    const grid=document.createElement('fieldset')
    grid.className='choices'
    const legend=document.createElement('legend')
    legend.textContent=label
    grid.append(legend)
    for(const [key,name] of Object.entries(items)){
      const option=button(name,()=>set(key),grid)
      option.setAttribute('aria-pressed',String(key===value))
    }
    parent.append(grid)
  }
  function tools(up:(()=>void)|undefined,remove:(()=>void)|undefined,copy?:()=>void,block=false,down?:()=>void){
    const bar=document.createElement('footer')
    if(block)bar.className='blockTools'
    if(up)button('↑ Выше',up,bar)
    if(down)button('↓ Ниже',down,bar)
    if(copy)button(block?'Копия блока':'Копия действия',copy,bar)
    if(remove)button(block?'Удалить блок':'Убрать',remove,bar).className='removeAction'
    parent.append(bar)
  }
  function traits(list:(keyof typeof keywords)[]){
    const keys=Object.keys(keywords) as (keyof typeof keywords)[]
    checks(keys.map(key=>({label:keywords[key],active:list.includes(key),toggle(){
      const index=list.indexOf(key)
      if(index>=0){list.splice(index,1);return}
      const conflict=key==='charge'?'rush':key==='rush'?'charge':undefined
      if(conflict&&list.includes(conflict))list.splice(list.indexOf(conflict),1)
      list.push(key)
    }})))
  }
  function text(label:string,value:string,set:(s:string)=>void){
    const field=document.createElement('input')
    field.type='text'
    field.required=true
    field.maxLength=40
    field.value=value
    let group={}
    field.onfocus=()=>{group={}}
    field.oninput=()=>{
      field.setCustomValidity(field.value.trim()?'':'Введите название')
      if(field.validity.valid)set(field.value)
      if(!panel.querySelector(':invalid')){notes.forEach(update=>update());save(group)}
    }
    row(label,field)
  }
  function number(label:string,value:number,set:(n:number)=>void,min=1,max=99){
    const field=document.createElement('input')
    field.type='number'
    field.min=String(min)
    field.max=String(max)
    field.required=true
    field.value=String(value)
    let group={}
    field.onfocus=()=>{group={}}
    field.oninput=()=>{
      if(field.validity.valid)set(field.valueAsNumber)
      if(!panel.querySelector(':invalid')){notes.forEach(update=>update());save(group)}
    }
    row(label,field).className='amount'
  }
  function select(key:string){
    current=key
  }
  function note(text:string|(()=>string)){
    const el=document.createElement('p')
    const update=()=>{
      el.textContent=typeof text==='function'?text():text
      el.hidden=!el.textContent
    }
    update()
    if(typeof text==='function'){
      el.className='branchHint'
      el.setAttribute('role','status')
      notes.push(update)
    }
    parent.append(el)
  }
  function remember(restore=false){
    notes.length=0
    occurrences.clear()
    for(const el of panel.querySelectorAll<HTMLDetailsElement>('details[data-section]')){
      const identity=sections.get(el)
      if(identity){
        openSteps.set(identity,el.open)
        if(restore)expanded.set(groupKeys.get(el)!,el.open)
      }
      else expanded.set(groupKeys.get(el)!,el.open)
    }
  }
  function reveal(key:string){jump=key}
  function finish(){
    if(jump){
      const details=panel.querySelector<HTMLDetailsElement>('details[data-section="'+jump+'"]')
      if(details){
        details.open=true
        details.querySelector('summary')?.focus({preventScroll:true})
        details.scrollIntoView({block:'start'})
      }
      jump=undefined
    }
  }
  function animation(step:import('../domain/actionFx.ts').Decorated,key:string){actionFields(parent,step,key,save)}
  return {animation,text,traits,finish,reveal,remember,select,note,page,title,pick,choices,button,tools,checks,number,group}
}
export type Controls=ReturnType<typeof controls>
