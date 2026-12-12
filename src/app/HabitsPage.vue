<script setup lang="ts">
import { label } from '../shared/format'
import {computed, ref} from 'vue'
import {useRoute} from 'vue-router'
import {getHabitDay, type HabitDay} from '../modules/habits'
import UiIcon from '../shared/ui/UiIcon.vue'
import ActivityTabs from './ActivityTabs.vue'
import HabitDisciplineCard from './HabitDisciplineCard.vue'
import { refreshToday, today } from './calendar'
import {habitsForDisplay, markHabitToday, showData, failed, status} from './history'
import {dateRange, dateWindow, scheduleLabel, shortDate} from './habits-display'

const week = computed(() => dateWindow(today.value, 7))
const weekLabel = computed(() => dateRange(week.value[0]!, today.value))
const dateTitle = computed(() => {
  const title = label(today.value, {weekday:'short'})
  return title.charAt(0).toUpperCase() + title.slice(1)
})
const longDate = computed(() => label(today.value))
const cards = computed(() => {
  const {habits, marks} = habitsForDisplay.value
  return habits.filter(habit => !habit.archivedOn || today.value < habit.archivedOn)
    .map(habit => {
      const days = week.value.map(date => getHabitDay(habit, marks, date, today.value))
      const current = days[6]!
      return {habit, days, current, canMark: current.scheduled || (habit.direction === 'harmful' && habit.startsOn <= today.value)}
    })
})
const editing = ref(useRoute().query.edit==='1')
const rating = ref<HTMLDialogElement>()
const ratingDay = ref<HabitDay>()
const ratingValue = ref(1)
const markError = ref('')

const retryMark = 'Наступил новый день. Повторите действие для новой даты.'
const retryRating = 'Наступил новый день. Откройте оценку заново.'

async function applyMark(day: HabitDay, value: number | boolean | null, retryMessage = retryMark) {
  const result = await markHabitToday(day, value)
  markError.value = result === 'date-changed' ? retryMessage : result === 'failed' ? status.value : ''
  return result
}

// Repeated taps toggle the last requested value while the transaction is pending.
const pendingChecks = new Map<string, {value:true|null}>()
async function toggle(day:HabitDay){
  const key=day.habit.id+day.date
  const pending=pendingChecks.get(key)
  const checked=pending ? pending.value : day.mark?.value
  const request={value:checked ? null : true as const}
  pendingChecks.set(key,request)
  await applyMark(day,request.value)
  if(pendingChecks.get(key)===request)pendingChecks.delete(key)
}

function openRating(day: HabitDay) {
  if (day.date !== refreshToday()) {
    markError.value = retryRating
    return
  }
  markError.value = ''
  ratingDay.value = day
  ratingValue.value = typeof day.mark?.value === 'number' ? day.mark.value : 1
  rating.value?.showModal()
}

async function saveRating(value: number | null) {
  if (ratingDay.value && (await applyMark(ratingDay.value, value, retryRating)) !== 'failed') {
    rating.value?.close()
  }
}

function chipLabel(day: HabitDay) {
  if (typeof day.mark?.value === 'number') return day.mark.value
  return day.scheduled || day.mark?.value === true ? Number(day.date.slice(-2)) : '–'
}
</script>

<template>
  <div class="habits-screen">
    <header class="habits-header">
      <div class="habits-top">
        <time :datetime="today"><span class="habits-weekday">{{ dateTitle }}, </span>{{ longDate }}</time>
        <div class="habits-tools">
          <RouterLink class="add-habit" :to="{name:'habit-new',query:editing ? {edit:'1'} : {}}" aria-label="Добавить привычку">
            <UiIcon name="plus"/>
          </RouterLink>
          <button type="button" class="edit-habits" role="switch" :aria-checked="editing" @click="editing=!editing">
            Правка <span aria-hidden="true"/>
          </button>
          <button class="habit-settings" aria-label="Настройки" @click="showData=true"><UiIcon name="settings"/></button>
        </div>
      </div>
      <ActivityTabs/>
    </header>

    <h1 class="habits-title">Привычки</h1>
    <HabitDisciplineCard />
    <section v-if="!cards.length">
      <h2>Нет активных привычек</h2>
      <p>Нажмите «+», чтобы добавить привычку.</p>
    </section>
    <p v-if="markError" class="mark-error" role="alert">{{ markError }}</p>

    <section v-for="{habit, days, current, canMark} in cards" :key="habit.id"
      class="habit-card" :aria-labelledby="'habit-'+habit.id">
      <div class="habit-row">
        <div>
          <h2 :id="'habit-'+habit.id">{{ habit.name }}</h2>
          <p v-if="habit.startsOn>today">Начнётся {{ shortDate(habit.startsOn) }}</p>
          <p v-else>{{ scheduleLabel(habit, today) }}</p>
          <p v-if="habit.archivedOn">Архив с {{ shortDate(habit.archivedOn) }}</p>
        </div>
        <div class="habit-card-actions">
          <RouterLink v-if="editing" class="habit-pencil" :to="{name:'habit-edit',params:{id:habit.id}}"
            :aria-label="`Редактировать привычку «${habit.name}»`"><UiIcon name="pencil"/></RouterLink>
          <RouterLink class="habit-chart" :to="{name:'habit-stats',params:{id:habit.id},query:editing?{edit:'1'}:{}}"
            :aria-label="`Статистика · ${habit.name}`"><UiIcon name="activity"/></RouterLink>
        </div>
      </div>
      <div class="habit-row habit-today">
        <div class="habit-week">
          <p>{{ weekLabel }}</p>
          <ul aria-label="Последние 7 дней">
            <li v-for="day in days" :key="day.date"
              :class="{marked:day.status==='done', harmful:day.status==='harmful', current:day.relation==='today'}"
              :aria-label="`${shortDate(day.date)} · ${day.mark?.value === true ? 'Отмечено' : day.mark?.value || (day.scheduled ? 'Нет отметки' : 'Вне расписания')}`">
              {{ chipLabel(day) }}
            </li>
          </ul>
        </div>
        <button v-if="habit.markType==='rating' && canMark" class="mark-habit" :disabled="failed" @click="openRating(current)">
          {{ current.mark?.value ?? 'Оценить' }}{{ current.mark ? ' / 10' : '' }}
        </button>
        <button v-else-if="canMark || current.mark" class="mark-habit" :disabled="failed"
          @click="toggle(current)">
          {{ current.mark?.value ? habit.markType==='rating' ? 'Снять оценку' : 'Отмечено' : 'Отметить' }}
        </button>
        <p v-else class="habit-unscheduled">Нет плана</p>
      </div>
    </section>

    <dialog ref="rating" :aria-label="ratingDay?.habit.name">
      <form @submit.prevent="saveRating(ratingValue)">
        <h2>{{ ratingDay?.habit.name }}</h2>
        <label>Оценка от 1 до 10
          <input v-model.number="ratingValue" type="number" required min="1" max="10" step="1" />
        </label>
        <p v-if="markError" role="alert">{{ markError }}</p>
        <button class="primary" :disabled="failed">Сохранить</button>
        <button v-if="ratingDay?.mark" type="button" @click="saveRating(null)">Снять оценку</button>
        <button type="button" @click="rating?.close()">Отмена</button>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.habits-screen{--habits-accent-panel:#29233e;display:grid;grid-template-columns:minmax(0,1fr);gap:13px}
.habits-header{position:sticky;top:0;z-index:2;display:grid;gap:10px;padding:calc(16px + env(safe-area-inset-top,0px)) 0 0;background:#101219;margin-bottom:-1px}
.habits-top,.habits-tools,.habit-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
.habits-top time{font-size:15px;font-weight:700;color:var(--purple);white-space:nowrap}
.habits-tools{flex-shrink:0}
.habits-tools button,.add-habit,.habit-pencil,.habit-chart{display:grid;place-items:center;flex-shrink:0;width:44px;min-height:44px;padding:0;border-radius:11px}
.add-habit{background:var(--purple);color:var(--bg)}
.add-habit svg{width:24px;height:24px}
.habit-pencil{background:#202532;color:var(--purple)}
.habit-pencil svg{width:18px;height:18px}
.habit-card-actions{display:flex;gap:4px}
.habit-chart{background:var(--habits-accent-panel);color:var(--purple)}
.habit-chart svg{width:20px;height:20px}
.habits-tools .habit-settings,.habits-tools .edit-habits{background:var(--panel)}
.habits-tools .edit-habits{display:flex;justify-content:center;gap:7px;width:105px;color:inherit;font-size:12px}
.edit-habits span{width:32px;height:18px;padding:3px;border-radius:9px;background:#373c4b}
.edit-habits span::before{content:'';display:block;width:12px;height:12px;border-radius:50%;background:#aeb6c9}
.edit-habits[aria-checked=true] span{background:#c5b7ff}
.edit-habits[aria-checked=true] span::before{transform:translateX(14px);background:#29233e}
.mark-error{color:inherit;border-inline-start:2px solid var(--purple);padding-inline-start:8px}
.habits-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.habit-card{display:grid;gap:12px}
.habit-card>.habit-row:first-child{min-height:44px}
.habit-card h2{margin:0;font-size:16px;line-height:21px;font-weight:600}
.habit-card p{margin:3px 0 0;font-size:12px;color:var(--soft);line-height:16px}
.mark-habit{background:var(--habits-accent-panel);flex-shrink:0}
.habit-week{flex:1;max-width:185px;min-width:0}
.habit-week p{margin:0 0 5px;font-size:11px;line-height:15px}
.habit-week ul{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;list-style:none;margin:0;padding:0}
.habit-week li{display:grid;place-items:center;min-height:22px;background:#202532;border:1px solid transparent;border-radius:5px;font-size:11px;font-weight:600}
.habit-week li.marked{background:#7364b7}.habit-week li.harmful{background:#843447}
.habit-week li.current{border-color:var(--purple)}
.mark-habit{width:clamp(80px,30vw,116px);padding:0 4px;border-radius:11px;font-size:13px}
.habit-card .habit-unscheduled{margin:0}
@media(max-width:360px){
  .habits-tools .edit-habits{width:auto;padding:0 8px}
  .habits-top time{font-size:14px}
  .habit-week ul{gap:3px}
}

@media(max-width:340px){.habits-weekday{display:none}.habits-tools{gap:5px}}
</style>
