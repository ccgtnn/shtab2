<script setup lang="ts">
import {computed, ref, watch} from 'vue'
import {useRoute} from 'vue-router'
import {getNextHabitDate, type HabitDay, type LocalDate} from '../modules/habits'
import { refreshToday, today } from './calendar'
import {failed, habitMarkBaseline, habitsForDisplay, markHabitStatDay, status} from './history'
import {scheduleLabel, shortDate} from './habits-display'
import {canEditHabitStatDay, getHabitStats, habitDayLabel} from './habit-stats'

const weekdays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const monthFormat = new Intl.DateTimeFormat('ru-RU',{month:'short'})
const dayFormat = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'})
const route = useRoute()
const back = computed(() => route.query.records ? {path:'/settings/records/habits'} : ({name:'habits',query:route.query.edit==='1'?{edit:'1'}:{}}))
const habit = computed(() => habitsForDisplay.value.habits.find(item=>item.id===route.params.id))
const stats = computed(() => habit.value && getHabitStats(habit.value,habitsForDisplay.value.marks,today.value))
const nextDate = computed(() => habit.value && stats.value && !stats.value.today.scheduled
  ? getNextHabitDate(habit.value,today.value) : null)
const rows = computed(() => weekdays.map((label,index)=>({
  label, days:stats.value?.days.filter((_,dayIndex)=>dayIndex%7===index) ?? [],
})))
const months = computed(() => {
  const labels = new Map<number,string>()
  let lastMonth = ''
  let previousColumn = 0
  stats.value?.days.forEach((day,index)=>{
    const month = day.date.slice(0,7)
    if (month===lastMonth) return
    lastMonth = month
    const label = monthFormat.format(new Date(day.date+'T12:00:00'))
    const column = Math.min(13,Math.max(previousColumn+2,Math.floor(index/7)+2))
    labels.set(column,label.charAt(0).toUpperCase()+label.slice(1))
    previousColumn = column
  })
  return labels
})

const dialog = ref<HTMLDialogElement>()
const selectedDate = ref<LocalDate>()
const selected = computed(() => stats.value?.days.find(day=>day.date===selectedDate.value))
const editable = computed(() => selected.value && canEditHabitStatDay(selected.value,today.value))
const editing = ref(false)
let baseline = habitMarkBaseline()
const rating = ref<number|string>(1)
const error = ref('')
const saving = ref(false)
watch(()=>route.params.id,()=>dialog.value?.close())

function show(day:HabitDay) {
  refreshToday()
  selectedDate.value = day.date
  editing.value = false
  error.value = ''
  dialog.value?.showModal()
}

function startEditing() {
  refreshToday()
  if (!editable.value) return
  const value = selected.value?.mark?.value
  rating.value = typeof value==='number' ? value : 1
  baseline = habitMarkBaseline()
  editing.value = true
}

async function save(value:boolean|number|null) {
  const day = selected.value
  if (!day || saving.value) return
  saving.value = true
  error.value = ''
  try {
    const result = await markHabitStatDay(day,value,baseline)
    if (selectedDate.value!==day.date) return
    if (result==='saved') editing.value = false
    else error.value = status.value
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Не удалось сохранить отметку.'
  } finally {
    saving.value = false
  }
}

function saveRating() {
  if (typeof rating.value==='number') void save(rating.value)
}

function dateLabel(date:LocalDate) {
  return dayFormat.format(new Date(date+'T12:00:00'))
}

function cellClass(day:HabitDay) {
  if (day.relation==='future') return 'future'
  const value = day.mark?.value
  if (typeof value==='number') {
    const level = value>=8?'high':value>=6?'mid':'low'
    return day.habit.direction==='harmful' ? 'harmful-'+level : level
  }
  if (value===true) return day.habit.direction==='harmful'?'harmful':'done'
  if (value===false) return 'explicit-skip'
  return day.status
}
</script>

<template>
  <article class="habit-stats">
    <button v-if="route.query.records" class="stats-back" @click="$router.back()">‹  Привычки</button>
    <RouterLink v-else class="stats-back" :to="back" replace>‹  Привычки</RouterLink>
    <template v-if="habit && stats">
      <header>
        <h1>{{ habit.name }}</h1>
        <p>{{ scheduleLabel(habit, today < habit.startsOn ? habit.startsOn : today) }}</p>
        <p v-if="nextDate" class="next-date">Следующий день · {{ shortDate(nextDate) }}</p>
      </header>

      <section aria-labelledby="recorded-heading">
        <h2 id="recorded-heading">Дни с записью</h2>
        <dl class="recorded">
          <div><dt>7 дней</dt><dd>{{ stats.recorded7 }}</dd></div>
          <div><dt>30 дней</dt><dd>{{ stats.recorded30 }}</dd></div>
          <div><dt>Сегодня</dt><dd>{{ habitDayLabel(stats.today,true) }}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="heatmap-heading">
        <div class="heatmap-heading"><h2 id="heatmap-heading">Тепловая карта</h2><span>12 недель</span></div>
        <div class="heatmap-months" aria-hidden="true">
          <span v-for="[column, label] in months" :key="column" :style="{gridColumn:column===13?'12 / 14':column+' / span 2'}" :class="{'last-month':column===13}">{{ label }}</span>
        </div>
        <div role="table" aria-label="Календарь отметок">
          <div v-for="row in rows" :key="row.label" class="heatmap-row" role="row">
            <span role="rowheader">{{ row.label }}</span>
            <div v-for="day in row.days" :key="day.date" role="cell">
              <button v-if="day.relation!=='future'" class="heatmap-cell" :class="[cellClass(day),{current:day.relation==='today'}]"
                :aria-label="`${dateLabel(day.date)} · ${habitDayLabel(day)}`" :title="habitDayLabel(day)"
                :data-date="day.date" @click="show(day)"/>
              <span v-else class="heatmap-cell future" :aria-label="`${dateLabel(day.date)} · Будущий день`"/>
            </div>
          </div>
        </div>
        <div v-if="habit.markType==='rating'" class="legend">
          <span><i :class="habit.direction==='harmful' ? 'harmful-high' : 'high'"/>{{ habit.direction==='harmful' ? 'Вредная · выше' : 'Выше оценка' }}</span><span><i :class="habit.direction==='harmful' ? 'harmful-low' : 'low'"/>Ниже оценка</span><span><i/>Без оценки</span>
        </div>
        <div v-else class="legend">
          <span><i :class="habit.direction==='harmful'?'harmful':'done'"/>{{ habit.direction==='harmful'?'Отмечено':'Выполнено' }}</span>
          <span><i/>Нет</span>
        </div>
        <p>Нажмите на день. Доступные отметки текущей недели можно изменить.</p>
      </section>

      <dialog data-revision-guard ref="dialog" class="day-dialog" aria-labelledby="habit-day-title">
        <template v-if="selected">
          <h2 id="habit-day-title">{{ habit.name }}</h2>
          <p><time :datetime="selected.date">{{ dateLabel(selected.date) }}</time></p>
          <p class="day-result">{{ habitDayLabel(selected) }}</p>
          <div v-if="editing && editable">
            <form v-if="habit.markType==='rating'" @submit.prevent="saveRating">
              <label>Оценка от 1 до 10
                <input v-model.number="rating" type="number" min="1" max="10" step="1" required>
              </label>
              <button class="primary" :disabled="failed || saving">Сохранить</button>
            </form>
            <div v-else class="day-options">
              <button class="positive" :disabled="failed || saving" @click="save(true)">{{ habit.direction==='harmful'?'Отметить':'Выполнено' }}</button>
              <button :disabled="failed || saving" @click="save(false)">Пропуск</button>
            </div>
            <button v-if="selected.mark" class="clear" :disabled="failed || saving" @click="save(null)">Очистить</button>
          </div>
          <button v-else-if="editable" class="edit-day" :disabled="failed || saving" @click="startEditing">Изменить</button>
          <p v-if="error" role="alert">{{ error }}</p>
          <button class="close-day" @click="dialog?.close()">Закрыть</button>
        </template>
      </dialog>
    </template>
    <p v-else role="status">Привычка не найдена.</p>
  </article>
</template>

<style scoped>
.habit-stats{display:grid;gap:13px;padding-top:var(--header-top)}
.stats-back{display:flex;align-items:center;justify-self:start;min-height:44px;color:var(--purple);font-weight:600;font-size:14px}
header{display:grid;gap:2px}
h1{margin:0;font-size:30px;line-height:37px;letter-spacing:-.6px}
header p{margin:0;line-height:18px}
.next-date{color:var(--purple)}
h2{margin:0;font-size:18px;line-height:22px}
.recorded{display:grid;grid-template-columns:31% 31% minmax(0,1fr);margin:12px 0 0}
.recorded dt{color:var(--soft);font-size:12px}
.recorded dd{margin:4px 0 0;font-size:25px;font-weight:700;line-height:33px}
.recorded div:last-child dd{font-size:14px;line-height:20px;color:var(--purple)}
.heatmap-heading{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.heatmap-heading span{font-size:12px;color:var(--purple);white-space:nowrap}
.heatmap-months,.heatmap-row{display:grid;grid-template-columns:23px repeat(12,minmax(0,1fr));gap:4px}
.heatmap-months{margin:12px 0 9px;min-height:15px}
.heatmap-months span{white-space:nowrap}
.heatmap-months .last-month{justify-self:end}
.heatmap-months,.heatmap-row [role="rowheader"]{font-size:10px;color:var(--soft)}
.heatmap-row{align-items:center;margin-bottom:4px}
.heatmap-cell,.legend i{display:block;background:var(--edge);border:1px solid transparent;border-radius:4px}
.heatmap-cell{height:24px;width:100%;min-width:0;min-height:0;padding:0}
.heatmap-cell.future{background:transparent;border:1px dashed #596176}
.heatmap-cell.current{border-color:var(--purple)}
.heatmap-cell.explicit-skip{border-color:#746783}
.heatmap-cell.explicit-skip.current{border-color:var(--purple)}
.heatmap-cell.done,.legend .done{background:#7364b7}
.heatmap-cell.harmful,.legend .harmful{background:#a34964}
.heatmap-cell.high,.legend .high{background:#8871d6}
.heatmap-cell.harmful-high,.legend .harmful-high{background:#ac4966}
.heatmap-cell.harmful-mid{background:#873c52}
.heatmap-cell.harmful-low,.legend .harmful-low{background:#603043}
.heatmap-cell.mid{background:#61519b}
.heatmap-cell.low,.legend .low{background:#554572}
.legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px;color:var(--soft);font-size:12px}
.legend span{display:flex;align-items:center;gap:4px}
.legend i{width:9px;height:9px;border-radius:2px;flex:none}
section>p{margin:10px 0 0;font-size:12px}
.day-dialog{display:grid;gap:12px;width:min(calc(100% - 20px),370px)}
.day-dialog:not([open]){display:none}
.day-dialog h2{font-size:22px;line-height:30px}
.day-dialog p{margin:0}
.day-dialog .day-result{font-size:17px;font-weight:600;color:inherit}
.day-options{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px}
.day-options .positive{background:#443761;color:var(--purple)}
.day-dialog .clear{width:100%;margin-top:8px}
.close-day{background:#202532;color:inherit}
@media(max-width:350px){
  .heatmap-months,.heatmap-row{grid-template-columns:19px repeat(12,minmax(0,1fr));gap:3px}
  .legend{column-gap:10px}
}
</style>
