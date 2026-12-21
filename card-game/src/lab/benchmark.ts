import {challenges} from './challenges.ts'
import {score} from './progress.ts'

export function setupBenchmark(){
  const button=document.querySelector<HTMLButtonElement>('#evaluate')!
  const summary=document.getElementById('summary')!,rows=document.getElementById('scores')!
  const results:{solved:boolean,count:number}[]=[]
  function render(){
    rows.replaceChildren()
    results.forEach(({solved,count},i)=>{
      const task=challenges[i],row=document.createElement('div')
      const best=score(task.id).best
      const title=document.createElement('strong'),bot=document.createElement('span')
      title.textContent=task.title
      bot.textContent=solved?'Бот ✓ · '+count+' д.':'Бот не решил'
      row.append(title,bot,best?'Вы ✓ · '+best+' д.':'Вы —')
      rows.append(row)
    })
  }
  button.onclick=()=>{
    let worker:Worker|undefined
    function stop(){
      worker?.terminate()
      button.disabled=false
    }
    function fail(){
      stop()
      summary.textContent='Не удалось завершить проверку. Попробуйте снова.'
    }
    results.length=0
    render()
    button.disabled=true
    summary.textContent='Идёт проверка…'
    try{
      worker=new Worker(new URL('./benchmarkWorker.ts',import.meta.url),{type:'module'})
      worker.onerror=fail
      worker.onmessage=({data})=>{
        results.push(data)
        render()
        if(results.length<challenges.length)return
        stop()
        const total=(set:string)=>{
          const group=results.filter((_,i)=>challenges[i].set===set)
          return group.filter(r=>r.solved).length+' из '+group.length
        }
        summary.textContent='Тренировка — '+total('training')+' · Экзамен — '+total('exam')+
          '. Числа рядом с галочкой показывают количество действий.'
      }
      worker.postMessage('start')
    }catch{fail()}
  }
  return render
}
