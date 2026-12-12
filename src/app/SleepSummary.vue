<script setup lang="ts">
import { computed } from 'vue'
import { duration, nightRating, sleep, sleepPeriod } from '../modules/sleep'
import { selected } from './demo'
import { nights } from './history'
import { heat, lengthText, points, times } from './sleep-view'
const row = computed(() => sleep.on(nights.value, selected.value))
const week = computed(() => sleepPeriod(nights.value, selected.value, 7).days)
defineEmits<{ edit: [] }>()
</script>
<template>
  <section>
    <RouterLink to="/body/sleep">
      <b>Сон</b><strong>{{ lengthText(duration(row)) }}</strong>
      <span>{{ times(row).bed }} → {{ times(row).wake }} · {{ points(nightRating(row)) }} / 10</span>
      <div>
        <i v-for="d in week" :key="d.date" :style="{ background: heat(d.rating, d.minutes !== null) }">{{
          points(d.rating)
        }}</i>
      </div>
    </RouterLink>
    <button @click="$emit('edit')">{{ row ? 'Изменить' : '+ Сон' }}</button>
  </section>
</template>
<style scoped>
a {
  display: grid;
  gap: 7px;
}
b,
button {
  color: var(--mint);
}
strong {
  font-size: 21px;
}
span {
  color: var(--soft);
  font-size: 13px;
}
div {
  display: flex;
  gap: 4px;
}
i {
  flex: 1;
  border-radius: 6px;
  text-align: center;
  font: 500 12px/26px system-ui;
}
i:last-child {
  outline: 1px solid var(--mint);
}
button {
  width: 100%;
  background: #19302e;
  margin-top: 10px;
}
</style>
