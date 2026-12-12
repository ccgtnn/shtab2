<script setup lang="ts">
import { computed } from 'vue'
import { goalProgress, goalState, type Goal } from '../modules/goals'
import { today } from './demo'

const props=defineProps<{goal:Goal,detail?:boolean}>()
const progress=computed(()=>goalProgress(props.goal))
const overdue=computed(()=>goalState(props.goal,today.value)==='overdue')
const date=(value:string)=>new Date(value+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})
</script>

<template>
  <div class="summary" :class="{detail,overdue}">
    <b>{{ goal.title }}</b>
    <div v-if="detail && goal.description" class="description">{{ goal.description }}</div>
    <div class="row deadline">
      <span>{{ goal.due ? 'До '+date(goal.due) : 'Без срока' }}</span>
      <strong v-if="overdue">Срок истёк</strong>
      <span v-else-if="goal.archivedOn">В архиве</span>
      <span v-else-if="goal.completedOn">Завершена</span>
    </div>
    <template v-if="progress.percent!==null">
      <progress max="100" :value="progress.percent" aria-label="Прогресс цели"/>
      <div class="row"><span>Этапы · {{ progress.done }} из {{ goal.stages.length }}</span>
        <strong>{{ progress.percent.toLocaleString('ru-RU',{maximumFractionDigits:2}) }}%</strong>
      </div>
    </template>
    <span v-else>Нет этапов</span>
  </div>
</template>

<style scoped>
.summary{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;border-radius:18px;padding:16px;background:var(--panel);border:1px solid var(--edge);font-size:13px;color:#aeb6c9}
.detail{background:#29233e;border-color:#443761}
b{font-size:16px;color:#f6f6fa}
.detail b{font-size:21px}
.description{white-space:pre-wrap;color:#d9dbe6;line-height:1.5}
.row{display:flex;align-items:center;justify-content:space-between;gap:6px}
strong{color:var(--mint);font-size:14px}
.overdue{border-color:#814550}
.overdue .deadline,.overdue .deadline strong{color:#ffadbc}
progress{appearance:none;border:0;width:100%;height:6px;overflow:hidden;border-radius:4px;background:#373b49}
progress::-webkit-progress-bar{background:#373b49}
progress::-webkit-progress-value{background:var(--mint)}
progress::-moz-progress-bar{background:var(--mint)}
</style>
