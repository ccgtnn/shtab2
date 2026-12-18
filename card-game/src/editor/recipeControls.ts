export function controls(panel:HTMLElement,refresh:()=>void,save:()=>void){
  let parent=panel
  const notes:(()=>void)[]=[]
  let current='keywords'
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
    }
    parent=body
    render()
    parent=panel
  }
  const expanded=new Map<string,boolean>()
  function group(key:string,label:string|(()=>string),open:boolean,render:()=>void){
    const details=document.createElement('details')
    details.dataset.section=key
    const summary=document.createElement('summary')
    const caption=()=>{summary.textContent=typeof label==='string'?label:label()}
    caption()
    details.oninput=caption
    details.open=expanded.get(key)??open

    const previous=parent
    parent=document.createElement('div')
    details.append(summary,parent)
    previous.append(details)
    render()
    parent=previous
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
  function tools(up:(()=>void)|undefined,remove:(()=>void)|undefined,copy?:()=>void,block=false){
    const bar=document.createElement('footer')
    if(block)bar.className='blockTools'
    if(up)button('↑ Выше',up,bar)
    if(copy)button(block?'Копия блока':'Копия действия',copy,bar)
    if(remove)button(block?'Удалить блок':'Убрать',remove,bar).className='removeAction'
    parent.append(bar)
  }
  function number(label:string,value:number,set:(n:number)=>void,min=1){
    const field=document.createElement('input')
    field.type='number'
    field.min=String(min)
    field.max='99'
    field.required=true
    field.value=String(value)
    field.oninput=()=>{
      if(field.validity.valid)set(field.valueAsNumber)
      if(!panel.querySelector(':invalid')){notes.forEach(update=>update());save()}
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
  function remember(){
    notes.length=0
    for(const el of panel.querySelectorAll<HTMLDetailsElement>('details[data-section]'))expanded.set(el.dataset.section!,el.open)
  }
  function expand(key:string){expanded.set(key,true)}
  return {expand,remember,select,note,page,title,pick,choices,button,tools,checks,number,group}
}
export type Controls=ReturnType<typeof controls>
