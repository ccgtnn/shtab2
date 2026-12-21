import type {ForcedResult} from './forcedExam.ts'
import type {StrategyResult} from './strategyExam.ts'

export type Report=StrategyResult|ForcedResult

function linesFor(r:Report,i:number){
  const peak='Максимум позиций на решение — '+r.peak
  if(!('replies' in r))return [notes[i],...r.turns.map((moves,j)=>'Ход '+(j+1)+' — '+moves),peak]
  const lines=[r.note,'Первый ход — '+r.turns[0]]
  if(r.replies){
    const label=r.solved?'Пример ответа':'Ответ, при котором задача не решена'
    lines.push('Проверено вариантов ответа — '+r.replies,
      label+' — '+r.turns[1], 'Второй ход — '+r.turns[2])
  }else lines.push('Партия закончилась на первом ходу.')
  return [...lines,peak]
}

// Displayed only in the report. Neither the planner nor the judge consumes this text.
const notes=[
  '7 ОЗ. Против вас 2/6 и 3/3 с двумя атаками. Вместе они наносят 8 урона.',
  '6 ОЗ. Ядовитый 1/2 может убрать провокатора 0/9 и открыть путь для удара на 7.',
  '6 ОЗ. На поле противника 2/1 и 6/7. На заморозку хватит маны лишь один раз.',
  '4 ОЗ. У противника 3/4 со щитом и выстрел на 2. На броню или призыв есть 2 маны.',
  '5 ОЗ. Два отряда 3/2 могут остановить противника 5/5 только вместе.',
  'Цель — 6 урона. Сейчас 3 маны. За 4 маны два рассечения подряд наносят 2 и 4.',
  'Цель — 9 урона. Можно подготовить отряд 0/6, прибавить 3 здоровья и превратить здоровье в атаку.',
  'Цель — 6 урона. Два зверя 1/2 получают по 2 к атаке от «Инстинкта стаи».',
  'Цель — 4 урона. Искра и детонация стоят вместе 4 маны. Сейчас доступно 3.',
  'Цель — 6 урона. Прибавка 2 к атаке действует на оба удара отряда 1/3.',
  '6 ОЗ. В проверочной руке «Инверсия». Она превращает оставшееся здоровье отряда 1/6 в атаку.',
  '6 ОЗ. «Инстинкт стаи» усиливает зверя с двумя атаками. Второй отряд не получает бонус.',
  '10 ОЗ. «Магический разряд» и «Огненная сфера» наносят 9. Отряд 1/4 добавляет последний удар.',
  '6 ОЗ. «Искра» и «Детонация» получают по 1 урона от усилителя 1/3.',
  '6 ОЗ. «Инстинкт хищника» даёт герою 4 атаки. Вместе с отрядами 1/1 и 2/3 этого хватает для победы.'
]

export function showStrategy(rows:HTMLElement,summary:HTMLElement,results:Report[],budget:number){
  const passed=results.filter(r=>r.solved).length
  const label=results.length&&'replies' in results[0]?'Стратегия II':'Стратегия'
  summary.textContent=label+' · '+passed+' из '+results.length+' при бюджете '+budget+
    '. Раскройте позицию, чтобы увидеть условия и ходы тактика.'
  for(const [i,r] of results.entries()){
    if(results[i-1]?.group!==r.group){
      const batch=results.filter(x=>x.group===r.group)
      const heading=document.createElement('h3')
      heading.textContent=r.group+' — '+batch.filter(x=>x.solved).length+' из '+batch.length
      rows.append(heading)
    }
    const detail=document.createElement('details'),title=document.createElement('summary')
    const status=document.createElement('span')
    status.textContent=r.solved?'Пройдено':'Не пройдено'
    if(r.solved)status.className='passed'
    title.append(r.title,' · ',status)
    detail.append(title)
    for(const line of linesFor(r,i)){
      const p=document.createElement('p')
      p.textContent=line
      detail.append(p)
    }
    rows.append(detail)
  }
}
