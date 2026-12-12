<script setup lang="ts">
import {computed} from 'vue'
import {goalProgress} from '../modules/goals'
import {toCalendarDay} from '../shared/calendar'
import {label} from '../shared/format'
import UiIcon from '../shared/ui/UiIcon.vue'
import {today} from './calendar'
import {goals} from './history'

const cards=computed(()=>goals.value.filter(g=>!g.archivedOn && !g.completedOn).map(goal=>({
  goal,progress:goalProgress(goal),left:goal.due?toCalendarDay(goal.due)-toCalendarDay(today.value):null
})))
const plural=new Intl.PluralRules('ru')
function remaining(days:number){
  if(days<0)return 'Срок истёк'
  if(!days)return 'Сегодня'
  const form=plural.select(days)
  return (form==='one'?'Остался ':'Осталось ')+days+' '+(form==='one'?'день':form==='few'?'дня':'дней')
}
</script>

<template>
  <div class="goals">
    <RouterLink class="heading" to="/activity/goals">Цели</RouterLink>
    <RouterLink v-for="{goal,progress,left} in cards" :key="goal.id" class="goal"
      :to="{name:'goals',params:{id:goal.id},query:{from:'plan'}}">
      <div><b>{{ goal.title }}</b><i><UiIcon name="right"/></i></div>
      <div>{{ goal.due?label(goal.due,{day:'numeric',month:'short',year:'numeric'}):'Без срока' }}
        <span v-if="left!==null" :class="{late:left<0}">{{ remaining(left) }}</span>
      </div>
      <div>Прогресс <strong>{{ progress.done }} из {{ goal.stages.length }}</strong></div>
      <div class="track"><div :style="{width:(progress.percent??0)+'%'}"/></div>
    </RouterLink>
  </div>
</template>

<style scoped>
.goals,.goal{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
.heading{padding-top:10px;font-size:18px;line-height:22px;font-weight:700;color:inherit}
.goal{padding:12px 15px 15px 17px;border-radius:17px;background:var(--panel);border:1px solid var(--edge);color:var(--soft);font-size:13px;line-height:17px;gap:10.5px}
.goal>div{display:flex;align-items:center;justify-content:space-between;gap:8px}
b{font-size:17px;line-height:21px;color:#f6f6fa;overflow-wrap:anywhere}
strong{font-size:13px}
strong,i,span{color:var(--purple)}
i,span{display:grid;place-items:center;background:#29233e;border-radius:11px}
i{flex:none;width:44px;height:44px}
span{padding:6px 8px;font-size:12px;line-height:16px}
.late{color:#ffadbc}
.track{height:6px;border-radius:4px;background:#202532}
.track div{height:100%;background:var(--purple);border-radius:inherit}
</style>
