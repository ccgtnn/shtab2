// Native picker keeps every section reachable on small screens, even with eight auras.
export function pagePicker(panel:HTMLElement){
  const nav=panel.querySelector('nav')
  if(!nav)return
  const tabs=[...nav.querySelectorAll<HTMLButtonElement>('button[data-page]')]
  if(!tabs.some(tab=>tab.getAttribute('aria-pressed')==='true'))tabs[0].click()
  const line=document.createElement('section')
  line.className='pagePicker'
  const picker=document.createElement('select')
  picker.setAttribute('aria-label','Раздел способностей')
  for(const tab of tabs){
    const n=tab.querySelector('b')!.textContent
    const count=tab.dataset.page!.startsWith('aura')?' №'+n:n==='0'?'':' · '+n
    picker.add(new Option(tab.dataset.title+count,tab.dataset.page,false,tab.getAttribute('aria-pressed')==='true'))
  }
  picker.onchange=()=>tabs[picker.selectedIndex].click()
  line.append('Раздел',picker)
  nav.before(line)
}

export function stepNavigation(panel:HTMLElement){
  const steps=[...panel.querySelectorAll<HTMLDetailsElement>('details[data-section^=step]')]
  if(!steps.length)return
  const bar=document.createElement('section')
  bar.className='stepNav'
  const jump=document.createElement('select')
  jump.setAttribute('aria-label','Перейти к шагу')
  jump.add(new Option('Шаги · '+steps.length+' / 8',''))
  jump.options[0].disabled=true
  for(const [i,el] of steps.entries()){
    const option=new Option('',String(i))
    jump.add(option)
    const update=()=>{option.text=el.querySelector('summary')!.textContent!}
    update()
    el.addEventListener('input',update)
  }
  jump.onchange=()=>{
    const el=steps[Number(jump.value)]
    jump.selectedIndex=0
    el.open=true
    el.querySelector('summary')!.focus({preventScroll:true})
    el.scrollIntoView({block:'start'})
  }
  const fold=document.createElement('button')
  fold.type='button'
  const update=()=>{
    fold.textContent=steps.some(s=>s.open)?'Свернуть все':'Раскрыть все'
  }
  fold.onclick=()=>{
    const open=!steps.some(s=>s.open)
    for(const el of steps)el.open=open
    update()
    steps[0].scrollIntoView({block:'start'})
  }
  for(const step of steps)step.addEventListener('toggle',update)
  update()
  bar.append(jump,fold)
  steps[0].before(bar)
}
