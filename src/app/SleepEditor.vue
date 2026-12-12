<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import {
  duration,
  localTime,
  resolveClock,
  sleep,
  sleepScore,
  targetWindow,
  type Night,
} from '../modules/sleep'
import { busy, commitSleep, nights, planBaseline, sleepWindow } from './history'
import { shift } from '../shared/calendar'
import { today } from './calendar'
import { label, lengthText, points } from '../shared/format'
import { times } from './sleep-view'

const mounted = ref(false)
const dialog = ref<HTMLDialogElement>()
const mode = ref<'target' | 'edit'>('edit')
const original = ref<Night | null>(null)
const date = ref(''),
  bed = ref(''),
  wake = ref(''),
  explicit = ref(''),
  zone = ref('')
const startChoice = ref<number | null>(null),
  endChoice = ref<number | null>(null)
const error = ref(''),
  legacy = ref(false),
  minutes = ref(0)
let baseline = planBaseline(),
  id = ''
const bedDate = computed(
  () => explicit.value || (date.value && bed.value >= wake.value ? shift(date.value, -1) : date.value),
)
function open(day: string, settings = false) {
  baseline = planBaseline()
  mode.value = settings ? 'target' : 'edit'
  const row = settings ? null : sleep.on(nights.value, day)
  original.value = row
  id = row?.id ?? crypto.randomUUID()
  error.value = ''
  date.value = day
  legacy.value = row?.kind === 'duration'
  minutes.value = duration(row) ?? 0
  const interval = row?.kind === 'interval' ? row : null
  const pair = interval ? times(interval) : sleepWindow.value
  bed.value = pair.bed
  wake.value = pair.wake
  zone.value = interval?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  startChoice.value = interval ? Math.floor(interval.start / 60000) * 60000 : null
  endChoice.value = interval ? Math.floor(interval.end / 60000) * 60000 : null
  explicit.value = ''
  if (interval) {
    const actual = localTime(interval.start, interval.zone).date
    if (actual !== bedDate.value) explicit.value = actual
  }
  mounted.value = true
  void nextTick(() => dialog.value?.showModal())
}
defineExpose({ open })
function options(day: string, value: string) {
  if (mode.value === 'target' || legacy.value || !day || !value) return []
  try {
    return resolveClock(day, value, zone.value)
  } catch {
    return []
  }
}
const starts = computed(() => options(bedDate.value, bed.value))
const ends = computed(() => options(date.value, wake.value))
function instant(list: number[], choice: number | null, old?: number) {
  if (!list.length) throw Error('Такого местного времени нет. Проверьте дату и перевод часов.')
  const exact = old === undefined ? undefined : list.find((ms) => ms === Math.floor(old / 60000) * 60000)
  if (exact !== undefined && choice === exact) return old!
  if (list.length === 1) return list[0]!
  if (choice === null || !list.includes(choice)) throw Error('Выберите одно из двух местных времён.')
  return choice
}
const preview = computed(() => {
  try {
    if (mode.value === 'target') return { target: targetWindow(bed.value, wake.value) }
    if (!date.value || date.value > today.value) throw Error('Укажите дату пробуждения не позднее сегодня.')
    const old = original.value
    const interval = old?.kind === 'interval' ? old : null
    const base = { id, date: date.value, rating: old?.rating }
    const row: Night = legacy.value
      ? { ...base, kind: 'duration', minutes: minutes.value }
      : {
          ...base,
          kind: 'interval',
          zone: zone.value,
          target: interval?.target ?? sleepWindow.value,
          start: instant(starts.value, startChoice.value, interval?.start),
          end: instant(ends.value, endChoice.value, interval?.end),
        }
    if (nights.value.some((r) => r.date === date.value && r.id !== id))
      throw Error('На эту дату сон уже записан.')
    const result = old ? sleep.edit(nights.value, id, row) : sleep.create(nights.value, row)
    return { row: result.at(-1)! }
  } catch (e) {
    return {
      message:
        e instanceof RangeError || (e instanceof Error && e.name === 'Error')
          ? e.message
          : 'Проверьте значения полей.',
    }
  }
})
async function save() {
  const value = preview.value
  if (busy.value || (!value.row && !value.target)) return
  try {
    if (value.target) await commitSleep({ kind: 'target', target: value.target }, baseline)
    else if (value.row) await commitSleep({ kind: original.value ? 'edit' : 'add', row: value.row }, baseline)
    dialog.value?.close()
  } catch (e) {
    error.value = (e as Error).message
  }
}
</script>
<template>
  <dialog
    v-if="mounted"
    @close="mounted = false"
    ref="dialog"
    data-revision-guard
    class="editor"
    aria-labelledby="sleep-heading"
  >
    <form @submit.prevent="save">
      <h2 id="sleep-heading">
        {{ mode === 'target' ? 'Режим сна' : original ? 'Правка сна' : 'Новая запись' }}
      </h2>
      <section v-if="mode === 'edit'">
        <label>Дата пробуждения<input type="date" v-model="date" :max="today" required /></label>
        <template v-if="original?.kind === 'duration'">
          <label v-if="legacy"
            >Длительность в минутах<input type="number" step="any" min="0" v-model.number="minutes" required
          /></label>
          <button type="button" @click="legacy = !legacy">
            {{ legacy ? 'Указать точное время' : 'Только длительность' }}
          </button>
        </template>
      </section>
      <section v-if="!legacy">
        <div class="pair">
          <label>Отбой<input type="time" v-model="bed" required /></label>
          <label>Подъём<input type="time" v-model="wake" required /></label>
        </div>
        <template v-if="mode === 'edit'">
          <label
            >Дата отбоя<input
              type="date"
              :value="bedDate"
              @input="explicit = ($event.target as HTMLInputElement).value"
              :max="date"
              required
          /></label>
          <button type="button" v-if="explicit" @click="explicit = ''">Определить дату по времени</button>
          <span>{{ zone }} · {{ bedDate ? label(bedDate) : '—' }} → {{ date ? label(date) : '—' }}</span>
          <label v-if="starts.length > 1"
            >Повтор часа отбоя<select v-model="startChoice" required>
              <option v-for="ms in starts" :key="ms" :value="ms">
                {{ new Date(ms).toISOString().slice(11, 16) }} UTC
              </option>
            </select></label
          >
          <label v-if="ends.length > 1"
            >Повтор часа подъёма<select v-model="endChoice" required>
              <option v-for="ms in ends" :key="ms" :value="ms">
                {{ new Date(ms).toISOString().slice(11, 16) }} UTC
              </option>
            </select></label
          >
        </template>
        <span v-else>Новый режим применяется к следующим записям. Оценки прошлых ночей сохранятся.</span>
      </section>
      <section v-if="preview.row">
        <div>
          Длительность <b>{{ lengthText(duration(preview.row)) }}</b>
        </div>
        <div>
          Оценка сна <b>{{ points(sleepScore(preview.row)) }} / 10</b>
        </div>
        <div v-if="original?.rating != null">
          Сохранённая оценка <b>{{ points(original.rating) }} / 10</b>
        </div>
      </section>
      <span v-if="error || preview.message" role="alert">{{ error || preview.message }}</span>
      <div class="buttons">
        <button type="button" @click="dialog?.close()">Отмена</button>
        <button class="submit" :disabled="busy || !!preview.message">Сохранить</button>
      </div>
    </form>
  </dialog>
</template>
<style scoped>
.editor {
  width: min(100%, 390px);
  padding: 20px;
  background: #101219;
  border: none;
  max-height: 94dvh;
}
form,
section {
  gap: 12px;
  min-width: 0;
}
section {
  display: grid;
}
h2 {
  font-size: 24px;
  margin: 0;
}
label,
section {
  color: var(--soft);
  font-size: 14px;
  font-weight: 600;
  min-width: 0;
}
input,
select {
  box-sizing: border-box;
  background: #222634;
  color: white;
  border: none;
  min-width: 0;
  width: 100%;
  min-height: 44px;
  padding: 10px;
  border-radius: 10px;
}
.pair,
.buttons {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.buttons {
  grid-template-columns: 2fr 3fr;
}
b {
  float: right;
  color: white;
}
span {
  font-size: 13px;
  font-weight: 400;
}
button {
  background: #222634;
}
.submit {
  background: var(--mint);
  color: #101219;
}
[role='alert'] {
  color: #ffa5a8;
}
</style>
