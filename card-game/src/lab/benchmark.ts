import {challenges,groups,independent} from './challenges.ts'
import {showStrategy} from './strategyView.ts'
import type {StrategyResult} from './strategyExam.ts'
import {score} from './progress.ts'

export function setupBenchmark(){
  const mode=document.querySelector<HTMLSelectElement>('#exam-mode')!
  const budget=document.querySelector<HTMLSelectElement>('#exam-budget')!
  const button=document.querySelector<HTMLButtonElement>('#evaluate')!
  const summary=document.getElementById('summary')!,rows=document.getElementById('scores')!
  const results:{solved:boolean,count:number}[]=[]
  let strategy:{results:StrategyResult[],limit:number}|undefined
  function render(){
    rows.replaceChildren()
    if(strategy)return showStrategy(rows,summary,strategy.results,strategy.limit)
    results.forEach(({solved,count},i)=>{
      const task=challenges[i],row=document.createElement('div')
      const group=groups.find(g=>g.tasks[0]===task)
      if(group){
        const name=document.createElement('h3')
        const batch=results.slice(i,i+group.tasks.length)
        name.textContent=group.title+' — '+batch.filter(r=>r.solved).length+' из '+group.tasks.length
        rows.append(name)
      }
      const best=score(task.id).best
      const title=document.createElement('strong'),bot=document.createElement('span')
      title.textContent=task.title
      bot.textContent=solved?'Бот ✓ · '+count+' д.':'Бот не решил'
      row.append(title,bot,best?'Вы ✓ · '+best+' д.':'Вы —')
      rows.append(row)
    })
  }
  button.onclick=()=>{
    const limit=Number(budget.value),label=mode.selectedOptions[0].text
    let worker:Worker|undefined
    function stop(){
      worker?.terminate()
      button.disabled=mode.disabled=budget.disabled=false
    }
    function fail(){
      stop()
      summary.textContent='Не удалось завершить проверку. Попробуйте снова.'
    }
    strategy=undefined
    results.length=0
    render()
    button.disabled=mode.disabled=budget.disabled=true
    summary.textContent='Идёт проверка…'
    try{
      worker=new Worker(new URL('./benchmarkWorker.ts',import.meta.url),{type:'module'})
      worker.onerror=fail
      worker.onmessage=({data})=>{
        if(data.strategy){
          stop()
          strategy={results:data.strategy,limit}
          render()
          return
        }
        results.push(data)
        render()
        if(results.length<challenges.length){
          summary.textContent='Проверено '+results.length+' из '+challenges.length
          return
        }
        stop()
        const solved=results.filter((r,i)=>r.solved&&independent.includes(challenges[i])).length
        summary.textContent=label+' · Экзамен II — '+solved+' из '+independent.length+' при бюджете '+limit+
          '. Числа рядом с галочкой показывают количество действий.'
      }
      worker.postMessage({budget:limit,mode:mode.value})
    }catch{fail()}
  }
  return render
}
