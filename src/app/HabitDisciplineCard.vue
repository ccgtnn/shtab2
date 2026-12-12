<script setup lang="ts">
import {computed, ref} from 'vue'
import {useRoute} from 'vue-router'
import UiIcon from '../shared/ui/UiIcon.vue'
import { today } from './calendar'
import {disciplineForDisplay} from './history'
import {dateRange, dateWindow, points, shortDate} from './habits-display'

const route = useRoute()
const period = ref(route.query.period === '30' ? 30 : 7)
const card = disciplineForDisplay
const dates = computed(() => dateWindow(today.value, period.value))
const start = computed(() => dates.value[0]!)
const daily = computed(() => {
  const values = new Map(card.value.heatmap(start.value, today.value).map(day => [day.date, day]))
  return dates.value.map(date => ({date, change: values.get(date)?.change ?? null}))
})
const change = computed(() => period.value === 7 ? card.value.change7 : card.value.change30)
const score = computed(() => card.value.currentIndex === null ? '—' : `${Math.round(card.value.currentIndex)} / 100`)
const graph = ref<HTMLDialogElement>()
const series = computed(() => card.value.heatmap(start.value, today.value).map(day => ({
  date: day.date,
  x: 32 + 270 * dates.value.indexOf(day.date) / (period.value - 1),
  y: 12 + 148 * (1 - day.index / 100),
})))
const graphLabels = computed(() => dates.value.flatMap((date, index) =>
  period.value === 7 || (index % 7 === 0 && index < period.value - 2)
    ? [{date, x:32 + 270 * index / (period.value - 1)}]
    : []))
const scaleLabels = [100, 75, 50, 25, 0]
</script>

<template>
  <section class="discipline-card" aria-labelledby="discipline-title">
    <div class="discipline-head">
      <h2 id="discipline-title">Дисциплина</h2>
      <button class="graph-button" aria-label="График дисциплины" @click="graph?.showModal()"><UiIcon name="activity"/></button>
      <div class="periods" role="group" aria-label="Период дисциплины">
        <button v-for="length in [7, 30]" :key="length" :aria-pressed="period===length" @click="period=length">{{ length }} дней</button>
      </div>
    </div>

    <div class="discipline-score">
      <output>{{ score }}</output>
      <span v-if="change!==null">{{ points(change) }} {{ period===7 ? 'за неделю' : 'за 30 дней' }}</span>
    </div>
    <div v-if="card.currentIndex!==null" class="discipline-track" role="meter" aria-label="Индекс дисциплины"
      :aria-valuenow="Math.round(card.currentIndex)" aria-valuemin="0" aria-valuemax="100">
      <span :style="{width: card.currentIndex + '%'}"/>
    </div>
    <p v-else>Данных для расчёта пока нет.</p>

    <div class="daily">
      <p>Изменение за день · баллы</p>
      <ul aria-label="Изменение по дням">
        <li v-for="day in daily" :key="day.date" :class="{current:day.date===today}"
          :style="day.change ? {'--cell-tint': day.change>0?'#328f6d':'#a33750','--intensity': Math.min(80,25+Math.abs(day.change)*6)+'%'} : {}"
          :aria-label="`${shortDate(day.date)} · ${day.change===null ? 'Нет данных' : points(day.change)}`">
          {{ points(day.change) }}
        </li>
      </ul>
    </div>

    <RouterLink class="calculation" :to="{name:'habit-discipline',query:{period}}">Расчёт баллов  ›</RouterLink>
  </section>

  <dialog ref="graph" class="discipline-chart" aria-labelledby="discipline-chart-title">
    <header>
      <div>
        <h2 id="discipline-chart-title">Дисциплина</h2>
        <p>Баллы по дням · {{ period }} дней</p>
      </div>
      <button aria-label="Закрыть" @click="graph?.close()">×</button>
    </header>
    <div class="chart-caption"><b>{{ score }}</b><span>{{ dateRange(start, today) }}</span></div>
    <svg v-if="series.length" class="chart" viewBox="0 0 320 195" role="img" aria-label="Индекс дисциплины по дням">
      <g v-for="(label,i) in scaleLabels" :key="label">
        <line x1="32" x2="302" :y1="12+i*37" :y2="12+i*37"/>
        <text x="20" :y="15+i*37" text-anchor="end">{{ label }}</text>
      </g>
      <polyline :points="series.map(({x,y})=>x+','+y).join(' ')" />
      <circle v-for="point in series" :key="point.date" :cx="point.x" :cy="point.y"
        :r="point.date===today ? 4 : period===7 ? 3 : 1.5"
        :class="{current:point.date===today}"/>
      <text v-for="label in graphLabels" :key="label.date" :x="label.x" y="181" text-anchor="middle">
        {{ label.date.slice(8) }}.{{ label.date.slice(5,7) }}
      </text>
    </svg>
    <p v-else>Данных для графика пока нет.</p>
  </dialog>
</template>

<style scoped>
.discipline-card{display:grid;gap:11px;background:#29233e;border-color:#443761;border-radius:21px}
.discipline-head,.discipline-score,.discipline-chart header,.chart-caption{display:flex;align-items:center;justify-content:space-between;gap:6px}
.discipline-head{gap:0}
.discipline-head h2{margin:0;line-height:22px;white-space:nowrap}
.graph-button{padding:0;color:var(--purple);background:none;flex-shrink:0}
.graph-button svg{width:20px;height:20px}
.periods{display:flex;gap:6px;margin-left:auto}
.periods button{padding:0 6px;width:73px;border:1px solid #65577f;border-radius:11px;background:#171329;color:inherit;font-size:12px;white-space:nowrap}
.periods button[aria-pressed=true]{border-color:#ad9af5}
.discipline-score output{font-size:33px;font-weight:700;letter-spacing:-1.155px;line-height:41px}
.discipline-score span,.calculation{color:var(--purple);font-size:13px;font-weight:600}
.discipline-track{height:6px;overflow:hidden;border-radius:4px;background:#554972}
.discipline-track span{display:block;height:100%;background:var(--purple);border-radius:inherit}
.daily p{margin:0 0 5px;color:#d2cce2;font-size:11px;line-height:15px}
.daily ul{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;list-style:none;margin:0;padding:0}
.daily li{display:grid;place-items:center;min-height:31px;border:1px solid #63567d;border-radius:5px;background:color-mix(in srgb,var(--cell-tint,#151226) var(--intensity,0%),#151226);font-size:11px}
.daily li.current{border-color:var(--purple)}
.calculation{display:grid;place-items:center;min-height:44px;border-radius:12px;background:#171329;border:1px solid #65577f}
.discipline-chart{width:min(calc(100% - 20px),370px);padding:19px}
.discipline-chart header{align-items:flex-start}
.discipline-chart h2{margin:0;font-size:25px}
.discipline-chart button{padding:0;background:#202532;color:inherit}
.chart-caption{margin:14px 0;color:var(--purple);font-size:13px}
.chart-caption span{color:var(--soft);font-size:11px}
.chart{display:block;width:100%;background:var(--bg);border-radius:14px}
.chart line{stroke:var(--edge)}
.chart polyline{fill:none;stroke:var(--purple);stroke-width:2}
.chart circle{fill:var(--purple)}
.chart circle.current{fill:var(--mint)}
.chart text{fill:var(--soft);font-size:10px}
@media(max-width:380px){
  .discipline-head h2{font-size:16px}
  .periods button{width:auto}
}
@media(max-width:340px){
  .discipline-head h2{font-size:15px}
  .periods{gap:4px}
  .periods button{padding:0 3px;font-size:11px}
}
</style>
