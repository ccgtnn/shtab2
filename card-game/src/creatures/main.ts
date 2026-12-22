import {loadGuardFrames} from '../scene/creature/guardFrame.ts'
import {profileData} from './rarityEffects.ts'
import {rarityPanel} from './rarityPanel.ts'
import {abilityPanel,type AbilityCue} from './abilityPanel.ts'
import {isStrike} from './combat.ts'
import {combatPanel,type Run} from './combatPanel.ts'
import {faces,profile,type Settings} from './settings.ts'
import {effectControls} from './effectControls.ts'
import {menu,owner,inactiveEffect,type Section} from './sections.ts'
import {controls} from './controls.ts'
import {preview} from './preview.ts'
import {mixRarities} from './field.ts'
import {categories,selection,type CategoryId,type Mode} from './comparisons.ts'
import {editor} from './editor.ts'
import {copySettings,readProfile,storage} from './storage.ts'

const canvas=document.querySelector('canvas')!
const caption=document.querySelector<HTMLElement>('#caption')!
const output=document.querySelector('output')!
const count=document.querySelector<HTMLInputElement>('#field input')!
const category=document.querySelector<HTMLSelectElement>('#compare select')!
const buttons=[...document.querySelectorAll<HTMLButtonElement>('nav button')]
const images=new Map<string,HTMLImageElement>()
const view=preview(canvas,images)
const device=()=>profile(innerWidth,innerHeight)
const profiles={phone:editor(readProfile('phone'),'phone'),desktop:editor(readProfile('desktop'),'desktop')}
const store=storage(output)
const panel=document.querySelector<HTMLDetailsElement>('body>details')!
const expanded={desktop:true,phone:false}
let active=device()
let mode:Mode='large'
let id:CategoryId=profiles[active].data.settings.windfury?'windfury':'frames'
let page:Section=id==='windfury'?'windfury':'portrait'
const model=()=>profiles[active]
const rarity=rarityPanel(refresh)
const styles=()=>model().data.byRarity!
const bulk=()=>mode==='field'&&model().selected===undefined
let current:Settings
let queued=0
let notice=''
let run:Run|undefined
let cue:AbilityCue|undefined
const syncAbility=abilityPanel(
  (kind,loop)=>{
    if(kind==='lifesteal'&&mode!=='large'){
      mode='large'
      refresh()
    }
    cue={kind,start:view.seconds(),loop};schedule()},
  ()=>{cue=undefined;schedule()}
)
const combat=combatPanel(
  next=>{run={...next,start:view.seconds()};schedule()},
  ()=>{run=undefined;schedule()},
  reaction=>{
    if(mode==='compare'&&!isStrike(reaction))mode='large'
    commit({reaction})
  }
)

function draw(){
  queued=0
  const {selected,data}=model()
  const inactive=mode==='compare'?inactiveEffect(id,current):undefined
  view.render(inactive?'large':mode,id,mode==='field'?data.settings:current,data.count,data.edits,selected,run,cue,styles())
  const scope=selected===undefined?'':(selected>=7?'Противник':'Союзник')+' №'+(selected%7+1)
  const hint=inactive?'Для сравнения включите «'+categories[inactive].title+'»':
    id==='sleep'?'Выбери траекторию для обоих состояний сна':
    id==='aura'?'Сравнение без цепей · выбор меняет только стиль':
    id==='effects'?'Выбор меняет только четыре эффекта':
    id==='silence'?'С щитом и без · выбор меняет только цепи':
    categories[id].shield?'Демо без цепей · выбор меняет оформление':'Нажми на вариант, чтобы применить'
  caption.textContent=mode==='compare'?(notice||hint):bulk()?'Все существа · противник сверху':
    (scope|| (current.side==='ally'?'Союзник':'Противник'))+' · '+faces[current.face]
  if(cue?.kind==='lifesteal')caption.textContent='До удара у героя 17 / 30 ОЗ · атака '+current.attack
  if(cue?.kind==='poison')caption.textContent=mode==='field'?'Атакует '+scope+' · цель напротив':'Снизу — атакующий · сверху — цель'
  if(mode!=='compare'&&selected!==undefined&&current.aura&&current.silence==='off')caption.textContent+=' · Источник ауры'
  document.querySelector('#scope strong')!.textContent=scope
}
function schedule(){
  if(!queued)queued=requestAnimationFrame(draw)
}
function save(drag=false){
  document.querySelector('textarea')!.hidden=true
  output.textContent=''
  store(active,model().data,drag)
}
function commit(patch:Partial<Settings>,drag=false){
  if(run){run=undefined;combat(page==='combat',current,bulk())}
  model().write(rarity.split(styles(),patch),bulk())
  save(drag)
  if(drag){syncEffects(page,current,k=>bulk()&&model().mixedEffect(k));schedule()}
  else refresh()
}
const sync=controls({
  current:()=>current,mixed:k=>bulk()&&!rarity.scoped(k)&&model().mixed(k),
  change:(k,drag)=>commit({[k]:current[k]},drag),
  reset:keys=>{
    if(rarity.reset(styles()))model().select()
    else model().resetGroup(keys,bulk())
    save()
    refresh()
  },
  play:key=>view.replay(key),
  showAura:()=>{
    if(!current.aura&&model().selected===undefined){model().toggle('aura',bulk());save()}
    mode='field'
    id='aura'
    refresh()
    if(active==='phone')panel.open=false
  },
  open:key=>{
    page=key
    if(key!=='portrait'&&key!=='health')id=key==='poison'?'poisonFx':key
    else if(mode==='compare')mode='large'
    refresh()
  },
  locked:()=>mode==='field'||model().selected!==undefined
})

const syncEffects=effectControls(key=>{
  page=key
  id=key==='poison'?'poisonFx':key
  model().toggle(key,bulk())
  save()
  refresh()
})

function refresh(){
  notice=''
  const m=model(),chosen=m.selected!==undefined
  current=rarity.sync(page,styles(),m.data.settings,{...(bulk()?m.bulk:m.current)},chosen)
  run=undefined
  if(mode==='compare'&&id==='combat'&&!isStrike(current.reaction)){
    current.reaction='damage'
  }
  category.querySelector<HTMLOptionElement>('option[value=combat]')!.textContent=current.reaction==='lethal'?'Гибель':categories.combat.title
  combat(page==='combat',current,bulk())
  if(!syncAbility(page,current,bulk(),mode==='compare',active+'/'+(m.selected??'all')))cue=undefined
  count.value=String(m.data.count)
  document.querySelector<HTMLElement>('#field')!.hidden=mode!=='field'
  document.querySelector<HTMLElement>('#compare')!.hidden=mode!=='compare'
  document.querySelector<HTMLElement>('#scope')!.hidden=!chosen
  document.querySelector<HTMLElement>('#reset')!.hidden=!chosen
  document.querySelector('#profile')!.textContent=active==='phone'?'Телефон':'ПК'
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(mode===button.dataset.mode)))
  canvas.style.cursor=mode==='field'||(mode==='compare'&&!inactiveEffect(id,current))?'pointer':'default'
  document.querySelector('textarea')!.hidden=true
  output.textContent=''
  category.value=id
  syncEffects(page,current,k=>bulk()&&model().mixedEffect(k))
  sync(page,mode==='compare'?id:undefined)
  cancelAnimationFrame(queued)
  draw()
}

function navigation(){
  menu(category,categories)
  category.value=id
  category.onchange=()=>{
    id=category.value as CategoryId
    page=owner(id)??'divine'
    refresh()
  }
  buttons.forEach(button=>button.onclick=()=>{
    mode=button.dataset.mode as Mode
    if(mode==='compare')page=owner(id)??'divine'
    refresh()
  })
  canvas.onclick=e=>{
    if(queued){cancelAnimationFrame(queued);draw()}
    if(mode==='compare'){
      const picked=view.optionAt(e.offsetX,e.offsetY)
      if(!picked)return
      const patch=selection(id,picked.s)
      const hidden=categories[id].shield&&(current.taunt!=='active'||current.silence!=='off')
      if(!hidden)mode='large'
      commit(patch)
      if(hidden){
        notice='Выбрано · '+picked.label+' · провокация без изменений'
        caption.textContent=notice
      }
    }else if(mode==='field'){
      const slot=view.pick(e.offsetX,e.offsetY)
      if(slot){model().select(slot.id);refresh()}
    }
  }
  document.querySelector<HTMLButtonElement>('#all')!.onclick=()=>{model().select();refresh()}
  document.querySelector<HTMLButtonElement>('#mix')!.onclick=()=>{
    const m=model()
    mixRarities(m.data.edits)
    m.select(m.selected)
    save()
    refresh()
  }
  count.onchange=()=>{
    const m=model()
    if(count.validity.valid&&count.value)m.data.count=count.valueAsNumber
    m.select(m.selected)
    save()
    refresh()
  }
}

function actions(){
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{model().resetSlot();save();refresh()}
  document.querySelector<HTMLButtonElement>('#profileReset')!.onclick=()=>{
    if(!confirm('Сбросить весь профиль '+(active==='phone'?'телефона':'ПК')+', включая настройки всех существ?'))return
    profiles[active]=editor(profileData(null,active),active)
    save()
    refresh()
  }
  document.querySelector<HTMLButtonElement>('#copy')!.onclick=()=>{
    const {data,selected,current}=model()
    copySettings({profile:active,...data,selected,current},output)
  }
  window.addEventListener('resize',()=>{
    const next=device()
    if(active===next){schedule();return}
    expanded[active]=panel.open
    active=next
    panel.open=expanded[active]
    refresh()
  })
  new ResizeObserver(schedule).observe(canvas)
}
async function start(){
  await loadGuardFrames()
  await Promise.all([...Object.keys(faces),'serafina','fire-trail','fire-burst'].map(async key=>{
    const image=new Image()
    const file=key.startsWith('fire-')?'fire/'+key+'.jpg':key+'.webp'
    image.src=import.meta.env.BASE_URL+'art/'+file
    await image.decode()
    images.set(key,image)
  }))
  panel.open=expanded[active]
  navigation()
  document.querySelector<HTMLElement>('#fxTabs')!.hidden=false
  actions()
  refresh()
}
start().catch(error=>{
  caption.textContent='Ошибка загрузки мастерской'
  console.error(error)
})
