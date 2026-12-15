import {mixer,unlock} from './audio'

const names:Record<string,string>={
  wind:'Ветер',distant:'Дальний гром',charge:'Заряд',arc:'Дуга',crack:'Треск',close:'Близкий гром',roll:'Раскат',
}
export function soundPanel(enabled:()=>boolean,paused:()=>boolean){
  const panel=document.querySelector<HTMLElement>('#sound-settings')!
  const profile=panel.querySelector('select')!
  const rows=panel.querySelector('.mix')!
  const status=panel.querySelector('output')!
  const copy=panel.querySelector<HTMLInputElement>('#levels')!
  const refresh:Array<()=>void>=[]
  const prepare=()=>{if(enabled())unlock()}
  document.querySelector('#tuning summary')!.addEventListener('click',prepare)
  function listen(key?:string){
    if(!enabled()||paused()){
      status.textContent=paused()?'Снимите игру с паузы':'Включите звук внизу поля'
      return
    }
    prepare()
    status.textContent=''
    void mixer.preview(key)
  }
  for(const key of mixer.mix.keys){
    const row=document.createElement('label')
    const solo=document.createElement('button')
    const input=document.createElement('input')
    const value=document.createElement('span')
    solo.textContent='▶'
    solo.setAttribute('aria-label','Прослушать · '+names[key])
    solo.onclick=()=>listen(key)
    Object.assign(input,{type:'range',min:'0',max:'100',step:'1'})
    input.oninput=()=>{
      profile.value='custom'
      mixer.set(key,input.valueAsNumber)
      value.textContent=input.value+'%'
      copy.hidden=true
    }
    refresh.push(()=>{
      input.value=String(mixer.levels.get(key))
      value.textContent=input.value+'%'
    })
    row.append(names[key],input,value)
    rows.append(solo,row)
  }
  function apply(index:number){
    profile.value=String(index)
    mixer.profile(index)
    refresh.forEach(update=>update())
    copy.hidden=true
    status.textContent=''
  }
  profile.onchange=()=>apply(Number(profile.value))
  panel.querySelector<HTMLButtonElement>('#mix-all')!.onclick=()=>listen()
  panel.querySelector<HTMLButtonElement>('#mix-stop')!.onclick=()=>mixer.stop(true)
  panel.querySelector<HTMLButtonElement>('#mix-reset')!.onclick=()=>apply(0)
  panel.querySelector<HTMLButtonElement>('#mix-copy')!.onclick=async()=>{
    copy.value=[...mixer.levels.values()].join(', ')
    try{
      await navigator.clipboard.writeText(copy.value)
      status.textContent='Уровни скопированы'
    }catch{
      copy.hidden=false
      copy.select()
      status.textContent='Скопируйте выделенные числа'
    }
  }
  apply(0)
}
