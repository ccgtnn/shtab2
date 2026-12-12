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

function edit(day:HabitDay){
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
  <section aria-label="Привычки за день">
    <RouterLink class="back" to="/activity/habits">Привычки ›</RouterLink>
    <p v-if="!habitOverview.cards.length">На эту дату нет активных привычек</p>
    <p v-if="error && !dialog?.open" role="alert">{{ error }}</p>
    <div v-for="{habit,current,days} in habitOverview.cards" :key="habit.id" class="metric"
      :style="{'--tone':habit.direction==='harmful'?'#963550':habit.color}">
      <div class="line">
        <span class="icon"><UiIcon :name="habit.direction==='harmful'?'repeat':'habit'"/></span>
        <div class="caption">{{ habit.name }}<p>{{ habitDayLabel(current) }}</p></div>
        <button v-if="canEditHabitStatDay(current,today)" :aria-label="habit.name" :aria-pressed="!!current.mark?.value"
          :disabled="failed || saving" @click="edit(current)">
          <UiIcon :name="habit.markType==='check'?(current.mark?.value?'check':'circle'):'rate'"/>
        </button>
      </div>
      <div class="heat">
        <span v-for="d in days" :key="d.date" :aria-label="d.date+' · '+habitDayLabel(d)"
          :class="{filled:!!d.mark?.value,active:d.date===current.date,binary:habit.markType==='check'}"
          :style="{'--intensity':typeof d.mark?.value==='number'?25+6.5*d.mark.value+'%':'85%'}">
          {{ typeof d.mark?.value==='number'?d.mark.value:d.mark?.value===false?'×':d.scheduled||d.mark?Number(d.date.slice(-2)):'–' }}
        </span>
      </div>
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
.caption,h2{overflow-wrap:anywhere;min-width:0}
.heat .filled.binary{background:color-mix(in srgb,var(--tone) 60%,#141929)}
</style>
