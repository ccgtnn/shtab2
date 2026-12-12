<script setup lang="ts">
import {computed,ref} from 'vue'
import {useRouter} from 'vue-router'
import {getDayPlan,getPile} from '../modules/tasks'
import {activeTasks,habitsForDisplay,goals,countdowns,commitGoal,planBaseline} from './history'
import {today} from './calendar'
import {displayDate,fields} from './countdown-view'
import {scheduleLabel} from './habits-display'
import type {Category,RecordRow} from './record-types'
import PlanEditor from './PlanEditor.vue'
import GoalEditor from './GoalEditor.vue'
import CountdownEditor from './CountdownEditor.vue'
const props=defineProps<{category:Category,day:string}>()
const router=useRouter()
const task=ref<InstanceType<typeof PlanEditor>>(),goal=ref<InstanceType<typeof GoalEditor>>(),timer=ref<InstanceType<typeof CountdownEditor>>()
const goalPage=ref(0)
const choose=ref<HTMLDialogElement>(),error=ref('')
const available=computed(()=>goals.value.filter(g=>!g.archivedOn&&!g.completedOn))
function habit(id?:string){
  return router.push({name:id?'habit-edit':'habit-new',params:id?{id}:{},query:{records:'1'}})
}
const add=computed(()=>({
  tasks:()=>task.value?.open(undefined,props.day||today.value),
  habits:()=>habit(),goals:()=>goal.value?.open('goal'),
  stages:()=>{goalPage.value=0;choose.value?.showModal()},timers:()=>timer.value?.open(),
} as Record<string,()=>void>)[props.category])
async function restore(id:string){
  try{await commitGoal({kind:'restore',id},planBaseline());error.value=''}
  catch(e){error.value=(e as Error).message}
}
const rows=computed<RecordRow[]>(()=>{
  switch(props.category){
    case 'tasks':{
      const data=activeTasks.value
      const tasks=new Map(data.tasks.map(t=>[t.id,t]))
      return [...getDayPlan(data,props.day||today.value),...getPile(data)].map(row=>{
        const item=tasks.get(row.taskId)!
        return {key:item.id+row.origin,title:item.title,detail:row.date??'Без даты',
          edit:()=>task.value?.open({task:item,row})}
      })
    }
    case 'habits':return habitsForDisplay.value.habits.map(h=>{
      const archived=h.archivedOn && h.archivedOn<=today.value
      return {key:h.id,title:h.name,detail:archived?'Архив':scheduleLabel(h,today.value),
        edit:archived?undefined:()=>habit(h.id),extra:[{label:'Отметки и история',run:()=>router.push({name:'habit-stats',params:{id:h.id},query:{records:'1'}})}]}
    })
    case 'goals':return goals.value.map(g=>({key:g.id,title:g.title,detail:g.archivedOn?'Архив':g.due??'Без срока',
      edit:g.archivedOn?undefined:()=>goal.value?.open('goal',g),
      extra:g.archivedOn?[{label:'Восстановить',run:()=>restore(g.id)}]:[{label:'В архив',run:()=>goal.value?.open('archive',g)}]}))
    case 'stages':return goals.value.flatMap(g=>g.stages.map(stage=>{
      const locked=g.archivedOn||g.completedOn
      return {key:stage.id,title:stage.title,detail:g.title+' · Вес '+stage.weight,
        edit:locked?undefined:()=>goal.value?.open('stage',g,stage),
        extra:locked?[]:[{label:'Удалить этап',run:()=>goal.value?.open('remove',g,stage)}]}
    }))
    case 'timers':return [...countdowns.value].sort((a,b)=>a.target-b.target).map(e=>{
      const {date,time}=fields(e.target,e.zone)
      return {key:e.id,title:e.title,detail:(e.archived?'Архив · ':'')+displayDate(date)+' · '+time,edit:()=>timer.value?.open(e)}
    })
    default:return []
  }
})
</script>
<template>
  <slot :rows="rows" :add="add"/>
  <p v-if="error" role="alert">{{error}}</p>
  <PlanEditor v-if="category==='tasks'" ref="task"/>
  <GoalEditor v-if="category==='goals'||category==='stages'" ref="goal"/>
  <CountdownEditor managed v-if="category==='timers'" ref="timer"/>
  <dialog v-if="category==='stages'" ref="choose"  data-revision-guard>
    <h2>Выберите цель</h2>
    <p v-if="!available.length">Сначала создайте активную цель</p>
    <button v-for="g in available.slice(goalPage*20,goalPage*20+20)" :key="g.id" @click="choose?.close();goal?.open('stage',g)">{{g.title}}</button>
    <button v-if="goalPage>0" @click="goalPage--">Назад</button>
    <button v-if="(goalPage+1)*20<available.length" @click="goalPage++">Дальше</button>
    <button @click="choose?.close()">Отмена</button>
  </dialog>
</template>
