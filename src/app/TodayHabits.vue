<script setup lang="ts">
import {ref,shallowRef} from 'vue'
import type {HabitDay} from '../modules/habits'
import UiIcon from '../shared/ui/UiIcon.vue'
import {habitOverview} from './today-habits'
import {canEditHabitStatDay,habitDayLabel} from './habit-stats'
import {failed,habitMarkBaseline,markHabitStatDay,status} from './history'
import { today, refreshToday } from './calendar'

const dialog=ref<HTMLDialogElement>()
const draft=shallowRef<{day:HabitDay,baseline:ReturnType<typeof habitMarkBaseline>,opened:string}>()
const score=ref(1)
const saving=ref(false)
const error=ref('')

let lastTap:{id:string,date:string,time:number}|undefined
function edit(day:HabitDay){
  const now=performance.now()
  if(saving.value)return
  if(day.habit.markType==='check'){
    if(lastTap?.id===day.habit.id && lastTap.date===day.date && now-lastTap.time<350)return
    lastTap={id:day.habit.id,date:day.date,time:now}
  }
  error.value=''
  draft.value={day,baseline:habitMarkBaseline(),opened:today.value}
  if(day.habit.markType==='check')return save(day.mark?.value ? null : true)
  score.value=typeof day.mark?.value==='number'?day.mark.value:1
  dialog.value?.showModal()
}
async function save(value:number|boolean|null){
  if(!draft.value || saving.value)return
  const {day,baseline,opened}=draft.value
  saving.value=true
  error.value=''
  try{
    if(refreshToday()!==opened)throw Error('Наступил новый день. Откройте дату заново.')
    if(await markHabitStatDay(day,value,baseline)==='failed')throw Error(status.value)
    dialog.value?.close()
  }catch(e){
    error.value=e instanceof Error?e.message:'Не удалось сохранить отметку'
  }finally{saving.value=false}
}
</script>
<template>
  <section class="today-habits" aria-label="Привычки за день">
    <RouterLink v-if="!habitOverview.cards.length" to="/activity/habits">На эту дату нет активных привычек ›</RouterLink>
    <p v-if="error && !dialog?.open" role="alert">{{ error }}</p>
    <div v-for="{habit,current,days} in habitOverview.cards" :key="habit.id" class="metric"
      :class="{harmful:habit.direction==='harmful'}">
      <RouterLink :to="{name:'habit-stats',params:{id:habit.id}}" :aria-label="'Статистика · '+habit.name">
        <UiIcon name="habit"/>
        <div class="copy">
          {{habit.name}}
          <div class="heat">
            <span v-for="d in days" :key="d.date" :aria-label="d.date+' · '+habitDayLabel(d)"
              :class="{filled:!!d.mark?.value,active:d.date===current.date,binary:habit.markType==='check',
                high:typeof d.mark?.value==='number'&&d.mark.value>=8}">
              {{ typeof d.mark?.value==='number'?d.mark.value:d.mark?.value===false?'×':d.scheduled||d.mark?Number(d.date.slice(-2)):'–' }}
            </span>
          </div>
        </div>
      </RouterLink>
      <button v-if="canEditHabitStatDay(current,today)" :aria-label="habit.name" :aria-pressed="!!current.mark?.value"
        :title="habitDayLabel(current)" :disabled="failed || saving" @click="edit(current)">
        <UiIcon v-if="habit.markType==='check'" :name="current.mark?.value?'check':'circle'"/>
        <template v-else>
          <UiIcon name="rate"/>
          <span class="rating">{{current.mark?.value??'—'}}</span>
        </template>
      </button>
    </div>
    <dialog ref="dialog" aria-labelledby="rating-title" @close="error=''">
      <form v-if="draft" @submit.prevent="save(score)">
        <h2 id="rating-title">{{ draft.day.habit.name }}</h2>
        <label>Оценка {{ score }} / 10<input v-model.number="score" type="range" min="1" max="10"></label>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="primary" :disabled="saving">Сохранить</button>
        <button v-if="draft.day.mark" type="button" :disabled="saving" @click="save(null)">Снять оценку</button>
        <button type="button" @click="dialog?.close()">Отмена</button>
      </form>
    </dialog>
  </section>
</template>
<style scoped>
.metric,a{display:flex;gap:10px;align-items:center}
a{flex:1;min-width:0;font-size:16px;font-weight:600;line-height:21px;color:#f6f6fa}
svg{flex:none}
.copy{flex:1;min-width:0}
.heat{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px;max-width:185px}
.heat span{text-align:center;background:#202532;border-radius:5px;font-size:11px;line-height:22px}
.heat .filled{background:#7364b7}
.heat .filled:not(.binary){background:#61519b}
.heat .filled.high{background:#8871d6}
.harmful .heat .filled{background:#963550}
.heat .active{outline:1px solid var(--purple);outline-offset:-1px}
.rating{font-size:11px;line-height:14px;font-weight:700}
.metric button[aria-pressed=true]{background:#443761;color:var(--purple)}
@media(max-width:359px){.heat{gap:3px}.heat span{font-size:9px}}
</style>
