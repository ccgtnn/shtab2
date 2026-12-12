<script setup lang="ts">
import { computed } from 'vue'
import { type sleepPeriod } from '../modules/sleep'
import { label, time } from '../shared/format'
const props = defineProps<{ days: ReturnType<typeof sleepPeriod>['days']; field: 'bed' | 'wake' }>()
const chart = computed(() => {
  const values = props.days.map((d) => d[props.field]).filter((v) => v !== null)
  if (!values.length) return null
  const min = Math.floor(Math.min(...values) / 30) * 30
  const step = Math.max(30, Math.ceil((Math.max(...values) - min) / 90) * 30)
  const points = props.days.map((d, i) => {
    const v = d[props.field]
    return {
      x: 53 + (i * 248) / (props.days.length - 1),
      y: v === null ? null : 140 - ((v - min) * 40) / step,
      text: time(v),
      day: label(d.date, { weekday: 'short', day: 'numeric' }).replace(',', ''),
    }
  })
  return { min, step, points }
})
</script>
<template>
  <section :id="field">
    <div>
      <h2>{{ field === 'bed' ? 'Отбой' : 'Подъём' }}</h2>
      <span
        >{{ label(days[0]!.date, { month: 'short', day: 'numeric' }) }} –
        {{ label(days.at(-1)!.date, { month: 'short', day: 'numeric' }) }}</span
      >
    </div>
    <svg
      v-if="chart"
      viewBox="0 0 318 170"
      role="img"
      :aria-label="field === 'bed' ? 'Динамика отбоя' : 'Динамика подъёма'"
    >
      <g v-for="i in [0, 1, 2, 3]" :key="i">
        <path :d="'M36 ' + (140 - 40 * i) + 'H312'" stroke="#343949" stroke-dasharray="3 3" />
        <text x="0" :y="144 - 40 * i">{{ time(chart.min + chart.step * i) }}</text>
      </g>
      <g v-for="(p, i) in chart.points" :key="'line' + i">
        <line
          v-if="p.y !== null && chart.points[i - 1]?.y != null"
          :x1="chart.points[i - 1]!.x"
          :y1="chart.points[i - 1]!.y!"
          :x2="p.x"
          :y2="p.y"
          stroke="currentColor"
          stroke-width="2.3"
        />
      </g>
      <g v-for="(p, i) in chart.points" :key="i" text-anchor="middle">
        <template v-if="p.y !== null">
          <circle :cx="p.x" :cy="p.y" :r="days.length === 30 ? 2.6 : 4" fill="currentColor">
            <title>{{ p.day }} · {{ p.text }}</title>
          </circle>
          <text
            v-if="days.length === 7"
            :x="p.x"
            :y="p.y - 9"
            fill="#f4f5fa"
            stroke="#191d27"
            stroke-width="3"
            paint-order="stroke"
          >
            {{ p.text }}
          </text>
        </template>
        <text v-if="i % Math.ceil(days.length / 7) === 0" :x="p.x" y="166">{{ p.day }}</text>
      </g>
    </svg>
    <p v-else>Нет записей с точным временем</p>
  </section>
</template>
<style scoped>
div {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
span {
  font-size: 12px;
  color: var(--soft);
}
svg {
  display: block;
  margin-top: 8px;
  color: var(--blue);
  fill: var(--soft);
  font-size: 10px;
  width: 100%;
}
#wake svg {
  color: var(--mint);
}
h2 {
  margin: 0;
}
</style>
