<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  duration,
  lastNight,
  monthCalendar,
  nightRating,
  sleep,
  sleepPeriod,
  type Night,
} from '../modules/sleep'
import { busy, commitSleep, local, nights, planBaseline, sleepWindow } from './history'
import { selected, title, today } from './demo'
import { heat, label, lengthText, points, time, timeline, times } from './sleep-view'
import SleepEditor from './SleepEditor.vue'
import SleepChart from './SleepChart.vue'
import UiIcon from '../shared/ui/UiIcon.vue'

const editor = ref<InstanceType<typeof SleepEditor>>()
const end = computed(() => (selected.value > today.value ? today.value : selected.value))
const latest = computed(() => lastNight(nights.value, end.value))
const target = computed(() =>
  latest.value?.kind === 'interval' ? (latest.value.target ?? sleepWindow.value) : sleepWindow.value,
)
const scale = computed(() => timeline(latest.value, target.value))
const range = ref<7 | 14 | 30>(7)
const stats = computed(() => sleepPeriod(nights.value, end.value, range.value))
const recent = computed(() =>
  nights.value
    .filter((r) => r.date <= end.value)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7),
)
const month = ref(end.value.slice(0, 7))
watch(end, (value) => (month.value = value.slice(0, 7)))
const calendar = computed(() => monthCalendar(nights.value, month.value))
const offset = computed(() => (new Date(month.value + '-01T00:00Z').getUTCDay() + 6) % 7)
function move(delta: number) {
  const d = new Date(month.value + '-01T00:00Z')
  d.setUTCMonth(d.getUTCMonth() + delta)
  month.value = d.toISOString().slice(0, 7)
}
const dialog = ref<HTMLDialogElement>()
const date = ref(end.value)
const row = computed(() => sleep.on(nights.value, date.value))
let baseline = planBaseline()
const confirm = ref(false),
  error = ref('')
const undo = ref<Night | null>(null)
watch(local, () => {
  undo.value = null
  dialog.value?.close()
})
function details(day: string) {
  date.value = day
  baseline = planBaseline()
  confirm.value = false
  error.value = ''
  dialog.value?.showModal()
}
async function remove() {
  if (!row.value) return
  const deleted = row.value
  try {
    await commitSleep({ kind: 'remove', id: deleted.id }, baseline)
    undo.value = deleted
    dialog.value?.close()
  } catch (e) {
    error.value = (e as Error).message
  }
}
async function restore() {
  if (!undo.value) return
  try {
    await commitSleep({ kind: 'restore', row: undo.value }, planBaseline())
    undo.value = null
    error.value = ''
  } catch (e) {
    error.value = (e as Error).message
  }
}
</script>
<template>
  <div class="sleep-page">
    <header>
      <div class="between">
        <b>{{ title }}</b
        ><button aria-label="Настройки режима" @click="editor?.open(end, true)">
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
          >
            <circle cx="12" cy="12" r="3" />
            <path
              d="M10 2h4l1 3 2 1 3-.4 2 3-2 2.4v2l2 2.4-2 3-3-.4-2 1-1 3h-4l-1-3-2-1-3 .4-2-3L4 13v-2L2 8.6l2-3 3 .4 2-1z"
            />
          </svg>
        </button>
      </div>
      <div class="tabs">
        <RouterLink to="/body">Сводка</RouterLink><b aria-current="page">Сон</b>
        <span
          v-for="name in ['Самочувствие', 'Вес', 'Тренировки', 'Лекарства', 'Медитация', 'ОКР']"
          :key="name"
          aria-disabled="true"
          >{{ name }}</span
        >
      </div>
    </header>
    <section class="hero">
      <div class="between">
        <h2>Последняя ночь</h2>
        <span v-if="latest"
          >{{ label(latest.date, { day: 'numeric', month: 'short' }) }} ·
          <b>{{ points(nightRating(latest)) }} / 10</b></span
        >
      </div>
      <div v-if="latest" class="pair">
        <span
          >Отбой<strong>{{ times(latest).bed }}</strong></span
        >
        <span
          >Подъём<strong>{{ times(latest).wake }}</strong></span
        >
      </div>
      <p v-else>Пока нет записей сна</p>
      <div class="track">
        <i :style="scale.goal" /><i v-if="latest?.kind === 'interval'" :style="scale.actual" />
      </div>
      <div class="between ticks">
        <span v-for="(tick, i) in scale.ticks" :key="i">{{ tick }}</span>
      </div>
      <div class="caption-sleep">
        {{ lengthText(duration(latest)) }} · Цель {{ target.bed }} – {{ target.wake }}
      </div>
      <div class="keys"><i /> Сон <i /> Целевое окно</div>
    </section>
    <button class="mint" @click="editor?.open(end)">
      {{ latest?.date === end ? 'Изменить время сна' : '+ Сон · ' + label(end) }}
    </button>
    <section class="averages">
      <div class="between">
        <h2>Средние</h2>
        <button v-for="n in [7, 14, 30] as const" :key="n" :aria-pressed="range === n" @click="range = n">
          {{ n }} дней
        </button>
      </div>
      <div class="pair">
        <span
          >Средний сон<strong>{{ lengthText(stats.minutes) }}</strong></span
        >
        <span
          >Отбой → подъём<strong>{{ time(stats.bed) }} → {{ time(stats.wake) }}</strong></span
        >
      </div>
      <div class="between">
        <span>Оценка сна · {{ Math.round(stats.coverage * range) }} из {{ range }} ночей</span
        ><b>{{ points(stats.rating) }} / 10</b>
      </div>
    </section>
    <section id="calendar">
      <div class="between">
        <h2>Календарь сна</h2>
        <b>{{ label(month + '-01', { month: 'long', year: 'numeric' }).replace(' г.', '') }}</b>
      </div>
      <div class="calendar-grid">
        <span v-for="d in ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']" :key="d">{{ d }}</span>
        <i v-for="n in offset" :key="n" />
        <button
          v-for="d in calendar"
          :key="d.date"
          :disabled="d.date > today"
          :aria-current="d.date === today ? 'date' : undefined"
          :aria-label="
            d.date +
            ' · ' +
            (d.minutes === null
              ? 'нет записи'
              : d.rating === null
                ? 'без оценки'
                : points(d.rating) + ' из 10')
          "
          :style="{ background: heat(d.rating, d.minutes !== null) }"
          @click="details(d.date)"
        >
          {{ Number(d.date.slice(-2)) }}{{ d.minutes !== null && d.rating === null ? '·' : '' }}
        </button>
      </div>
      <div class="between">
        <button aria-label="Предыдущий месяц" @click="move(-1)"><UiIcon name="left" /></button>
        <span>· без оценки</span
        ><button :disabled="month >= today.slice(0, 7)" aria-label="Следующий месяц" @click="move(1)">
          <UiIcon name="right" />
        </button>
      </div>
    </section>
    <SleepChart :days="stats.days" field="bed" />
    <SleepChart :days="stats.days" field="wake" />
    <section v-if="recent.length">
      <h2>Последние ночи</h2>
      <button class="night" v-for="r in recent" :key="r.id" @click="details(r.date)">
        <div class="between">
          {{ label(r.date) }} <b>{{ points(nightRating(r)) }} / 10</b>
        </div>
        <div class="between">
          {{ times(r).bed }} → {{ times(r).wake }} <span>{{ lengthText(duration(r)) }}</span>
        </div>
      </button>
    </section>
    <section v-if="undo" class="undo" role="status">
      <div class="between">Запись удалена<button :disabled="busy" @click="restore">Восстановить</button></div>
      <span v-if="error">{{ error }}</span>
    </section>
    <dialog ref="dialog" data-revision-guard aria-labelledby="detail-title">
      <h2 id="detail-title">{{ label(date) }}</h2>
      <template v-if="row && !confirm">
        <p>
          Отбой → подъём <strong>{{ times(row).bed }} → {{ times(row).wake }}</strong>
        </p>
        <p>
          Длительность <strong>{{ lengthText(duration(row)) }}</strong>
        </p>
        <p>
          Оценка сна <strong>{{ points(nightRating(row)) }} / 10</strong>
        </p>
      </template>
      <p v-else>{{ confirm ? 'Удалить запись сна?' : 'Нет записи сна' }}</p>
      <span v-if="error" role="alert">{{ error }}</span>
      <div class="buttons">
        <button @click="dialog?.close()">{{ confirm ? 'Отмена' : 'Закрыть' }}</button>
        <button v-if="confirm" :disabled="busy" @click="remove">Да, удалить</button>
        <button
          v-else
          class="mint"
          @click="dialog?.close(); editor?.open(date)"
        >
          {{ row ? 'Изменить запись' : 'Добавить запись' }}
        </button>
      </div>
      <button v-if="row && !confirm" class="delete" @click="confirm = true">Удалить</button>
    </dialog>
    <SleepEditor ref="editor" />
  </div>
</template>
<style scoped src="./sleep.css"></style>
