<script setup lang="ts">
import {computed} from 'vue'
import {useRoute} from 'vue-router'
import { shift } from '../shared/calendar'
import { today } from './calendar'
import {disciplineForDisplay} from './history'
import {dateRange, points, shortDate} from './habits-display'
import type {HabitDay} from '../modules/habits'

const route = useRoute()
const period = computed(() => route.query.period === '30' ? 30 : 7)
const start = computed(() => shift(today.value, 1 - period.value))
const history = disciplineForDisplay
const current = computed(() => history.value.day(today.value))
const windowStart = computed(() => history.value.history(start.value, today.value)[0]?.previous ?? null)
const previousChange = computed(() => current.value && windowStart.value !== null
  ? current.value.previous - windowStart.value
  : null)
const score = (value:number|null) => value === null ? '—' : `${Math.round(value)} / 100`
function markLabel(day:HabitDay) {
  if (typeof day.mark?.value === 'number') return `${day.mark.value} / 10`
  if (day.mark?.value === true) return 'Отмечено'
  return day.habit.markType === 'rating' ? 'Нет оценки' : 'Нет отметки'
}
</script>

<template>
  <article class="discipline-details">
    <header><RouterLink class="back" :to="{name:'habits',query:{period}}">‹  Привычки</RouterLink><time :datetime="today">{{ shortDate(today) }}</time></header>
    <h1>Дисциплина</h1>
    <section aria-label="Индекс">
      <dl>
        <div><dt>На начало периода</dt><dd>{{ score(windowStart) }}</dd></div>
        <div><dt>За {{ dateRange(start, shift(today,-1)) }}</dt><dd>{{ points(previousChange) }}</dd></div>
        <div><dt>Сегодня</dt><dd>{{ points(history.dayChange) }}</dd></div>
        <div><dt>Текущий индекс</dt><dd>{{ score(history.currentIndex) }}</dd></div>
      </dl>
    </section>
    <section v-if="current">
      <div class="daily-heading"><h2>Сегодня</h2><b>{{ current.done }}/{{ current.planned }}</b></div>
      <dl>
        <div v-for="day in current.habits" :key="day.habit.id">
          <dt>{{ day.habit.name }}</dt><dd>{{ markLabel(day) }}</dd>
        </div>
      </dl>
      <p v-if="!current.habits.length">На сегодня отметок и планов нет.</p>
    </section>
    <section>
      <h2>Как считаются баллы</h2>
      <p>Отсчёт начинается с 50. За день индекс проходит одну десятую расстояния до процента выполненных полезных привычек. Пока день идёт, пропуски не снижают индекс.</p>
      <p>Галочка или сохранённая оценка даёт одну отметку. В дневной план входят только запланированные полезные привычки.</p>
      <p>Каждая отмеченная вредная привычка вычитает 3 балла. Дневное снижение ограничено 10 баллами. Индекс остаётся в диапазоне от 0 до 100.</p>
    </section>
  </article>
</template>

<style scoped>
.discipline-details{display:grid;gap:12px;padding-top:calc(20px + env(safe-area-inset-top,0px))}
header,.daily-heading,dl div{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
header{align-items:center}header .back{min-width:137px}
h1{margin:0;font-size:25px}
.daily-heading h2{margin:0 0 9px}
time,dt,p{color:var(--soft);font-size:14px}
dl,dd{margin:0}
dl{display:grid;gap:10px}
dd,.daily-heading b{font-weight:600;color:var(--purple);text-align:right}
dd{flex-shrink:0}
[aria-label="Индекс"] dl div:last-child{padding-top:10px;border-top:1px solid var(--edge)}
[aria-label="Индекс"] dl div:last-child dd{color:inherit}
p+p{margin-top:12px}
</style>
