<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRoute, useRouter, onBeforeRouteLeave} from 'vue-router'
import type {Habit, HabitPause, HabitSchedule, HabitScheduleVersion, Weekday} from '../modules/habits'
import {parseHabitId} from '../modules/habits'
import { refreshToday, today } from './calendar'
import { shift } from '../shared/calendar'
import {commitHabitEditor, readHabitEditor} from './history'
import {shortDate} from './habits-display'

const route = useRoute()
const router = useRouter()
let draftChanged=false
onBeforeRouteLeave(()=>!route.query.records || !draftChanged || confirm('Выйти без сохранения привычки?'))
const editId = typeof route.params.id === 'string' ? route.params.id : undefined
const back = route.query.records ? {path:'/settings/records/habits'} : {name:'habits',query:editId || route.query.edit==='1' ? {edit:'1'} : {}}
const baseline = ref<Awaited<ReturnType<typeof readHabitEditor>>>()
const original = computed(() => baseline.value?.habits.find(habit => habit.id === editId))
const currentVersion = computed(() => original.value?.scheduleVersions.at(-1))
const error = ref('')
const saving = ref(false)
const archiveError = ref(false)
const name = ref('')
const markType = ref<Habit['markType']>('check')
const direction = ref<Habit['direction']>('helpful')
const color = ref('#c5b7ff')
const iconId = ref('check')
const scheduleKind = ref<HabitSchedule['kind']>('daily')
const weekdays = ref<Weekday[]>([])
const every = ref<number|string>(2)
const effectiveFrom = ref(today.value)
const archiveDate = ref(today.value)
const pauses = ref<HabitPause[]>([])
const isReplacement = computed(() => original.value && (
  original.value.markType !== markType.value || original.value.direction !== direction.value
))
const replacementLastDay = computed(() => isReplacement.value && original.value?.archivedOn
  ? shift(original.value.archivedOn,-1)
  : null)
const dateLabel = computed(() => isReplacement.value ? 'Замена с' : original.value ? 'Расписание с' : 'Дата начала')
const days = [
  [1,'Пн'],[2,'Вт'],[3,'Ср'],[4,'Чт'],[5,'Пт'],[6,'Сб'],[7,'Вс'],
] as const
const schedules = [['daily','Каждый день'],['weekly','Дни недели'],['interval','Интервал']] as const
const colors = [['#c5b7ff','Сиреневый'],['#85e1c9','Мятный'],['#79bbff','Голубой'],['#ffcd89','Персиковый']] as const
const icons = [['check','Галочка'],['repeat','Повтор'],['heart','Сердце'],['lotus','Лотос']] as const
const latest = (...dates:string[]) => dates.sort().at(-1)!
const latestMark = computed(() => baseline.value?.marks.reduce((date,mark) =>
  mark.habitId===editId && mark.date>date ? mark.date : date,'') ?? '')
const endDateMin = computed(() => latest(today.value,original.value?.startsOn ?? '',latestMark.value ? shift(latestMark.value,1) : ''))
const scheduleDateMin = computed(() => latest(today.value,original.value?.startsOn ?? '',currentVersion.value?.effectiveFrom ?? ''))
const dateMin = computed(() => isReplacement.value ? endDateMin.value : original.value ? scheduleDateMin.value : '')

function setMarkType(value:Habit['markType']) {
  markType.value = value
  effectiveFrom.value = latest(effectiveFrom.value,dateMin.value)
}
function adjustDate() {
  effectiveFrom.value = latest(effectiveFrom.value,dateMin.value)
}

onMounted(async () => {
  try {
    refreshToday()
    baseline.value = await readHabitEditor()
    const habit = original.value
    if (!habit) {
      if (editId) error.value = 'Привычка не найдена.'
      return
    }
    if (habit.archivedOn && habit.archivedOn <= today.value) {
      error.value = 'Привычка уже в архиве.'
      return
    }
    name.value = habit.name
    markType.value = habit.markType
    direction.value = habit.direction
    color.value = habit.color
    iconId.value = habit.iconId
    const version = currentVersion.value!
    scheduleKind.value = version.schedule.kind
    if (version.schedule.kind === 'weekly') weekdays.value = [...version.schedule.weekdays]
    if (version.schedule.kind === 'interval') every.value = version.schedule.every
    pauses.value = version.pauses?.filter(pause => pause.until > scheduleDateMin.value)
      .map(pause => ({from:latest(pause.from,scheduleDateMin.value),until:pause.until})) ?? []
    effectiveFrom.value = scheduleDateMin.value
    archiveDate.value = endDateMin.value
  } catch {
    error.value = 'Не удалось загрузить привычки. Откройте форму заново.'
  }
})

function toggleDay(day:Weekday) {
  weekdays.value = weekdays.value.includes(day)
    ? weekdays.value.filter(value => value!==day)
    : [...weekdays.value,day].sort()
}

function schedule():HabitSchedule {
  if (scheduleKind.value === 'weekly') {
    const [first,...rest] = weekdays.value
    if (first === undefined) throw Error('Выберите хотя бы один день недели.')
    return {kind:'weekly',weekdays:[first,...rest]}
  }
  if (scheduleKind.value === 'interval') {
    if (typeof every.value !== 'number' || !Number.isSafeInteger(every.value) || every.value<1) {
      throw Error('Введите положительный интервал в днях.')
    }
    return {kind:'interval',every:every.value}
  }
  return {kind:'daily'}
}

function scheduleVersion():HabitScheduleVersion {
  const from = effectiveFrom.value
  const selectedPauses = pauses.value.map(pause => {
    if (!pause.from || !pause.until || pause.from >= pause.until) throw Error('Укажите начало и конец каждой паузы.')
    if (pause.from<from) throw Error('Пауза должна начинаться в дату действия расписания или позже.')
    return {...pause}
  })
  return {effectiveFrom:from,schedule:schedule(),...(selectedPauses.length ? {pauses:selectedPauses} : {})}
}

function save() {
  archiveError.value = false
  void submit(date => {
    const trimmedName = name.value.trim()
    if (!trimmedName) throw Error('Введите название привычки.')
    const habit = original.value
    const metadata = {name:trimmedName,color:color.value,iconId:iconId.value}
    if (!habit || isReplacement.value) {
      const version = scheduleVersion()
      if (version.effectiveFrom < dateMin.value) throw Error('Выберите допустимую дату начала.')
      const replacement:Habit = {
        ...metadata,id:parseHabitId(crypto.randomUUID()),markType:markType.value,direction:direction.value,
        startsOn:version.effectiveFrom,archivedOn:null,scheduleVersions:[version],
      }
      return habit ? {kind:'replace',id:habit.id,habit:replacement} : {kind:'create',habit:replacement}
    }
    const version = scheduleVersion()
    const previous = currentVersion.value!
    const previousPauses = (previous.pauses ?? []).filter(pause=>pause.until>version.effectiveFrom)
      .map(pause=>({from:latest(version.effectiveFrom,pause.from),until:pause.until}))
    const changed = JSON.stringify(version.schedule)!==JSON.stringify(previous.schedule)
      || JSON.stringify(version.pauses ?? [])!==JSON.stringify(previousPauses)
      || version.effectiveFrom!==latest(date,habit.startsOn,previous.effectiveFrom)
    return {kind:'edit',id:habit.id,patch:metadata,schedule:changed ? version : undefined}
  })
}

function archive() {
  const habit = original.value
  archiveError.value = true
  if (habit) void submit(() => {
    if (!archiveDate.value || archiveDate.value<endDateMin.value) throw Error('Укажите допустимую дату архивирования.')
    return {kind:'archive',id:habit.id,date:archiveDate.value}
  })
}

async function submit(edit:(date:string)=>Parameters<typeof commitHabitEditor>[0]) {
  if (saving.value || !baseline.value) return
  const path = route.fullPath
  error.value = ''
  saving.value = true
  try {
    const date = refreshToday()
    await commitHabitEditor(edit(date),baseline.value,date)
    draftChanged=false
    if (route.fullPath===path) {
      if(route.query.records && history.state?.back)router.back()
      else await router.replace(back)
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Не удалось сохранить привычку.'
  } finally {
    saving.value = false
  }
}

function addPause() {
  const from = latest(effectiveFrom.value,dateMin.value)
  pauses.value.push({from,until:shift(from,1)})
}
function updatePause(index:number, key:keyof HabitPause, value:string) {
  const current = pauses.value[index]
  if (current) pauses.value[index] = {...current,[key]:value}
}
</script>

<template>
  <article class="habit-editor">
    <button v-if="route.query.records" type="button" class="back" @click="router.back()">‹  Привычки</button>
    <RouterLink v-else class="back" :to="back" replace>‹  Привычки</RouterLink>
    <h1>{{ editId ? 'Настроить привычку' : 'Новая привычка' }}</h1>
    <template v-if="baseline && (!editId || (original && (!original.archivedOn || original.archivedOn>today)))">
      <form @input="draftChanged=true" @click="($event.target as HTMLElement).closest('button[aria-pressed]') && (draftChanged=true)"  @submit.prevent="save">
        <section>
          <label for="habit-name">Название</label>
          <input id="habit-name" v-model="name" required placeholder="Например, чтение">
        </section>

        <section aria-label="Тип отметки">
          <div class="section-head"><span>Тип отметки</span><b>{{ markType==='check' ? 'Галочка' : 'Шкала 1–10' }}</b></div>
          <div class="choices">
            <button type="button" :aria-pressed="markType==='check'" @click="setMarkType('check')">Галочка</button>
            <button type="button" :aria-pressed="markType==='rating'" @click="setMarkType('rating')">Шкала 1–10</button>
          </div>
        </section>

        <section aria-label="Повтор">
          <div class="section-head"><span>Повтор</span><b>{{ schedules.find(([key])=>key===scheduleKind)?.[1] }}</b></div>
          <div class="choices">
            <button v-for="[key,label] in schedules" :key="key" type="button" :aria-pressed="scheduleKind===key"
              @click="scheduleKind=key">{{ label }}</button>
          </div>
          <div v-if="scheduleKind==='weekly'" class="weekdays" role="group" aria-label="Дни недели">
            <button v-for="[day,label] in days" :key="day" type="button" :aria-pressed="weekdays.includes(day)"
              @click="toggleDay(day)">{{ label }}</button>
          </div>
          <template v-if="scheduleKind==='interval'">
            <div class="choices">
              <button v-for="step in [2,3,5,7]" :key="step" type="button" :aria-pressed="every===step" @click="every=step">
                {{ step }} {{ step<5 ? 'дня' : 'дней' }}
              </button>
            </div>
            <label for="habit-interval">Интервал в днях</label>
            <input id="habit-interval" v-model.number="every" type="number" min="1" step="1" required>
          </template>
          <label for="habit-effective">{{ dateLabel }}</label>
          <input id="habit-effective" v-model="effectiveFrom" type="date" :min="dateMin"
            :max="original?.archivedOn ? shift(original.archivedOn,-1) : undefined" required>
          <p v-if="isReplacement">Будет создана новая привычка. Прежние отметки останутся в истории.</p>
          <p v-if="replacementLastDay">
            Новая привычка действует по <time :datetime="replacementLastDay">{{ shortDate(replacementLastDay) }}</time> включительно.
          </p>
        </section>

        <details class="editor-options">
          <summary>Дополнительные параметры</summary>
          <label for="habit-direction">Направление</label>
          <select id="habit-direction" v-model="direction" @change="adjustDate">
            <option value="helpful">Полезная</option>
            <option value="harmful">Вредная</option>
          </select>
          <label for="habit-color">Цвет</label>
          <select id="habit-color" v-model="color">
            <option v-if="original && !colors.some(([value])=>value===original?.color)" :value="original.color">{{ original.color }}</option>
            <option v-for="[value,label] in colors" :key="value" :value="value">{{ label }}</option>
          </select>
          <label for="habit-icon">Иконка</label>
          <select id="habit-icon" v-model="iconId">
            <option v-if="original && !icons.some(([value])=>value===original?.iconId)" :value="original.iconId">{{ original.iconId }}</option>
            <option v-for="[value,label] in icons" :key="value" :value="value">{{ label }}</option>
          </select>
          <fieldset v-for="(pause,index) in pauses" :key="index">
            <legend>Пауза {{ index+1 }}</legend>
            <label :for="'habit-pause-from-'+index">Начало паузы</label>
            <input :id="'habit-pause-from-'+index" :value="pause.from" type="date"
              @input="updatePause(index,'from',($event.target as HTMLInputElement).value)">
            <label :for="'habit-pause-until-'+index">Возобновление</label>
            <input :id="'habit-pause-until-'+index" :value="pause.until" type="date"
              @input="updatePause(index,'until',($event.target as HTMLInputElement).value)">
            <button type="button" @click="pauses.splice(index,1)">Убрать паузу</button>
          </fieldset>
          <button type="button" @click="addPause">Добавить паузу</button>
        </details>

        <p v-if="error && !archiveError" role="alert">{{ error }}</p>
        <button class="primary" :disabled="saving">{{ isReplacement ? 'Заменить привычку' : editId ? 'Сохранить' : 'Сохранить привычку' }}</button>
        <button v-if="route.query.records" type="button" class="cancel" @click="router.back()">Отмена</button>
        <RouterLink v-else class="cancel" :to="back" replace>Отмена</RouterLink>
      </form>

      <details v-if="original && !original.archivedOn" class="editor-options">
        <summary>Архивирование</summary>
        <p>Отметки сохранятся в истории.</p>
        <label for="habit-archive-date">Архивировать с</label>
        <input id="habit-archive-date" v-model="archiveDate" type="date" :min="endDateMin">
        <p v-if="error && archiveError" role="alert">{{ error }}</p>
        <button type="button" :disabled="saving" @click="archive">Архивировать</button>
      </details>
      <p v-else-if="original?.archivedOn">Архив с {{ shortDate(original.archivedOn) }}</p>
    </template>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <p v-else role="status">Загрузка привычки…</p>
  </article>
</template>

<style scoped>
.habit-editor{display:grid;gap:11px;padding-top:calc(20px + env(safe-area-inset-top,0px))}
.back{justify-self:start;min-width:117px;background:var(--panel);border-radius:11px;font-size:12px}
h1{font-size:31px;line-height:1.23;letter-spacing:-1px;margin:0}
form{gap:11px;min-width:0}
section,.editor-options{display:grid;gap:7px;min-width:0;padding:13px;border:1px solid var(--edge);border-radius:17px;background:var(--panel)}
label,.section-head,summary{font-size:13px;font-weight:600}
label{color:var(--soft)}
.section-head{display:flex;justify-content:space-between;gap:5px}
.section-head b{color:var(--purple)}
input,select{width:100%;min-width:0;max-width:100%;min-height:44px;margin:0;padding:8px 11px;font:inherit;font-size:16px;color:inherit;background:#202532;border:1px solid var(--edge);border-radius:11px}
input[type=date]{display:block;appearance:none}
.choices,.weekdays{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:7px}
.choices button,.weekdays button{min-width:0;padding:0 3px;border-radius:11px;background:#29233e;color:var(--purple);font-size:12px}
.choices button[aria-pressed=true],.weekdays button[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--purple)}
.primary{min-height:48px}
.cancel{display:grid;place-items:center;min-height:44px;border-radius:11px;background:var(--panel);color:var(--soft);font-size:13px;font-weight:600}
.editor-options>summary{cursor:pointer}
.editor-options[open]>*+*{margin-top:7px}
.editor-options label{display:block}
.editor-options button{width:100%}
fieldset{min-width:0;border:1px solid var(--edge);border-radius:11px;padding:8px}
fieldset>*+*{margin-top:6px}
[role=alert]{color:#ffb6bf}
</style>
