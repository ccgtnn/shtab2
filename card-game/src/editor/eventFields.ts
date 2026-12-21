import {tribes} from '../domain/abilityBuilder.ts'
import {playFilters,type PlayFilter} from '../domain/effects/playHistory.ts'
import {filters} from './targetFilters.ts'
import {schools} from '../domain/factions.ts'
import {events,isEvent,turnEvent,type EventName} from '../domain/effects/events.ts'
import type {CreatureRecipe,Effect} from '../domain/effects/model.ts'
import {limits} from '../domain/effects/registry.ts'
import type {Controls} from './recipeControls.ts'

export const hints={
  shieldLost:'Щит поглотил удар. Барьер, нулевой урон и немота не считаются.',
  killUnit:'Срабатывает при атаке или ответном ударе, если источник выжил, а его противник погиб.',
  hitHero:'Учитывается потеря здоровья от атаки или ответного удара этого существа.',
  turnStart:'После начала вашего хода и обычного добора карты.',
  turnEnd:'Перед передачей хода и снятием временных бонусов.',
  freezeEnemy:'Срабатывает при новой заморозке противника. Повторное наложение на уже замороженную цель не считается.',
  summoned:'Учитываются розыгрыш из руки и призыв эффектом.',
  markedDeath:'За каждое отмеченное существо, погибшее на стороне противника.',
  heroDamaged:'Срабатывает только в ход владельца.',
  secretTriggered:'Срабатывает при раскрытии собственного секрета.',
  cardPlayed:'После успешного розыгрыша карты. Сам источник и призыв без розыгрыша не учитываются.',
  spellCast:'Срабатывает при успешном розыгрыше вашего заклинания выбранной школы.',
  allyHealed:'Любое союзное существо, включая источник, восстановило хотя бы 1 ОЗ. Учитывается только фактическое лечение.',
  allyFull:'Другое союзное существо восстановило хотя бы 1 ОЗ и достигло максимума здоровья.',
  allyDeath:'За каждое другое погибшее союзное существо, если источник выжил.',
  enemyDeath:'За каждое погибшее вражеское существо, если источник выжил.'
}

export function eventDefaults(when:Effect['when']){
  return when==='cardPlayed'?{played:'any' as const}:{}
}

export function eventPicker(ui:Controls,r:CreatureRecipe){
  ui.page('events','Другие события',r.effects.filter(e=>isEvent(e.when)).length,
    'Выберите событие, затем настройте действие и частоту. Каждый блок срабатывает независимо.',()=>{
    if(r.effects.length>=limits.blocks){ui.note('Достигнут предел в 8 блоков.');return}
    ui.choices('Добавить реакцию',events,'',key=>{
      const when=key as EventName
      ui.select(when+r.effects.filter(e=>e.when===when).length)
      r.effects.push({when,...eventDefaults(when),steps:[when==='secretTriggered'?{action:'retaliate',target:'randomEnemy',amount:1}:
        when==='allyHealed'?{action:'healGrowth',target:'healedUnit',amount:1}:{action:'armor',target:'ownHero',amount:1}]})
    })
  })
}

export function eventFields(ui:Controls,e:Effect){
  if(e.when==='death'){
    ui.pick('Когда выполнить блок',{always:'Всегда',exists:'Если на поле есть подходящий персонаж'},e.requires?'exists':'always',v=>{
      if(v==='always')delete e.requires
      else e.requires={side:'enemy',health:'any'}
    })
    if(e.requires){
      ui.note('Проверяются выжившие герои и существа. Тип и порог атаки исключают героев.')
      filters(ui,e.requires,'chosenUnit',()=>{})
    }
    return
  }
  if(e.when!=='selfDamaged'&&!isEvent(e.when))return
  if(turnEvent(e.when)){
    const heroOnly=e.steps.every(s=>'action' in s&&(s.action==='armor'||s.action==='heal'))
    ui.pick('Длительность',heroOnly?{board:'Пока источник на поле',match:'До конца партии'}:
      {board:'Пока источник на поле'},e.duration??'board',v=>{
      if(v==='match')e.duration='match'
      else delete e.duration
    })
    if(e.duration)ui.note('Бонус героя сохранится после гибели или немоты источника.')
    if(!heroOnly)ui.note('До конца партии можно закрепить броню и лечение своего героя.')
  }
  if(e.when==='shieldLost')ui.pick('Кто потерял щит',{any:'Любой союзник',self:'Сам источник',other:'Другой союзник'},e.shieldOwner??'any',v=>{
    if(v==='self'||v==='other')e.shieldOwner=v
    else delete e.shieldOwner
  })
  if(e.when==='summoned')ui.pick('Тип существа',{any:'Любой',...tribes},e.summoned??'any',v=>{
    if(v==='any')delete e.summoned
    else e.summoned=v as keyof typeof tribes
  })
  if(e.when==='cardPlayed')ui.pick('Разыгранная карта',playFilters,e.played!,v=>e.played=v as PlayFilter)
  if(e.when==='spellCast')ui.pick('Школа заклинания',{any:'Любая школа',...schools},e.school??'any',v=>{
    if(v==='any')delete e.school
    else e.school=v as Effect['school']
  })
  if(e.when==='freezeEnemy')ui.pick('Заморозки за ход',{each:'Каждая новая',first:'Только первая за ход'},e.first?'first':'each',v=>{
    if(v==='first'){e.first=true;delete e.perTurn}
    else delete e.first
  })
  ui.group('frequency',()=>[e.perTurn&&'За ход до '+e.perTurn,e.limit&&'Всего до '+e.limit].filter(Boolean).join(' · ')||'Ограничить число срабатываний',false,()=>{
    ui.note('0 — без ограничения. Счётчик общий для всех действий этого блока.')
    if(!turnEvent(e.when)&&!e.first)ui.number('За один ход',e.perTurn??0,n=>{if(n)e.perTurn=n;else delete e.perTurn},0)
    ui.number('Всего',e.limit??0,n=>{if(n)e.limit=n;else delete e.limit},0)
  })
}
