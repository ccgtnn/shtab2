import {preset,visuals,type ActionFx,type LayerFx} from '../domain/actionFx.ts'
import {controlsFor} from '../domain/traitFx.ts'

type Visual=LayerFx['visual']
export const library:Record<string,Visual[]>={
  'Удар и магия':['strike','fire','burn','lightning','ice','freeze'],
  'Защита и контроль':['shield','barrier','taunt','cloak','silence'],
  'Изменения на поле':['placement','aura','windfury','heal','buff','debuff'],
  'Срабатывания':['bleed','poison','lifesteal','destroy','rattle','rebirth'],
  'Временные знаки':['poisonMark','lifestealMark','rattleMark','rebirthMark']
}

export function actionName(fx?:ActionFx){
  if(!fx)return 'Стандарт'
  return visuals[fx.visual]+(fx.extra?' + '+visuals[fx.extra.effect.visual]:'')
}

export function choosePrimary(fx:ActionFx|undefined,visual:Visual):ActionFx{
  if(fx?.visual===visual)return structuredClone(fx)
  return {...preset(visual),...(fx?.spread?{spread:fx.spread}:{}),...(fx?.extra?{extra:fx.extra}:{})}
}

// Keep timing, tint and sound choice. A school or strike weight identifies the profile.
export function profileLayer({visual,color,ms,sound,variant,extra,spread}:ActionFx):ActionFx{
  const keep=variant&&visual!=='destroy'&&(!controlsFor(visual)||visual==='freeze')
  return {visual,color,ms,sound,...(keep?{variant}:{}),...(extra?{extra}:{}),...(spread?{spread}:{})}
}

export function previewTargets(key:string,step:object,sharedVolley:boolean){
  const target='target' in step?step.target:undefined
  const neighbors='scope' in step&&(step.scope==='neighbors'||step.scope==='enemies')
  const spread=sharedVolley||['splash','area','freezeGroup','armorVolley'].includes(key)||
    key==='damage'&&(target==='enemyUnits'||target==='allOthers'||neighbors)
  const destroy=key==='destroy'
  const several=spread||key==='groupStats'||key==='allies'||destroy&&target==='allOthers'||key==='burn'&&(!!target||neighbors)
  return {several,spread,destroy}
}

export function actionHints(body:HTMLElement,fx:ActionFx,group:string){
  const help=document.createElement('p')
  body.append(help)
  if(fx?.visual==='bleed'||fx?.extra?.effect.visual==='bleed')
    help.append('Число на капле служит подписью. Оно не задаёт длительность эффекта и не наносит урон. ')
  if(fx?.visual==='rattleMark'||fx?.extra?.effect.visual==='rattleMark')
    help.append('Для срабатывания добавь «Предсмертный хрип» отдельным слоем. Знак не меняет способности карты. ')
  if(group==='secret')help.append('Оба слоя и звук запускаются при раскрытии секрета. Розыгрыш остаётся скрытым. ')
  if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='taunt'||layer?.visual==='windfury'))
    help.append('Щит и вихрь временные. Они не меняют выбор цели и число атак. ')
  if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='poison'||layer?.visual==='poisonMark'||layer?.visual==='aura'))
    help.append('Временный эффект не даёт ауру и не отравляет цель. Знак яда и срабатывание можно сочетать в двух слоях. ')
  if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='lifesteal'||layer?.visual==='lifestealMark'))
    help.append('Поток идёт от цели к источнику действия. Здоровье восстанавливает только способность карты. ')
  if([fx,fx?.extra?.effect].some(layer=>layer?.visual==='rebirth'||layer?.visual==='rebirthMark'))
    help.append('Знак и огонь не возвращают существо на поле. Для этого нужна способность «Перерождение». ')
  if(fx?.visual==='cloak'||fx?.extra?.effect.visual==='cloak')
    help.append('Покров плавно исчезает. Скрывает от выбора цели только способность «Маскировка». ')
  if(fx?.visual==='barrier'||fx?.extra?.effect.visual==='barrier')
    help.append('Руны показывают эффект. Вид защиты и её срок определяет способность карты. ')
  if(group==='silence')help.append('При попадании цель сначала теряет способности, затем получает урон. Постоянные цепи берутся из мастерской. ')
  else if(fx?.visual==='silence'||fx?.extra?.effect.visual==='silence')help.append('Цепи только показывают эффект. Способности цели сохраняются, если само действие их не снимает. ')
  if(group!=='freeze'&&(fx?.visual==='freeze'||fx?.extra?.effect.visual==='freeze'))
    help.append('Лёд служит оформлением. Замораживает только действие заморозки. ')
  if(group==='burn')help.append('Эффект появляется при добавлении уровней. В начале хода сохраняется «Завеса». ')
  if(!help.textContent)help.remove()
}
