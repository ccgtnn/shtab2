<script setup lang="ts">
import {computed} from 'vue'
import {exercises} from './history'
import {strip} from './strength-view'
const props=defineProps<{date:string}>()
const days=computed(()=>strip(exercises.value,props.date))
</script>
<template>
  <div class="days" aria-label="Тренировки за семь дней">
    <RouterLink v-for="day in days" :key="day.date" :class="{done:day.done}"
      :to="'/body/workouts/session/'+day.date" :aria-label="day.date+(day.done?' · Тренировка':' · Нет тренировки')">
      {{Number(day.date.slice(-2))}}
    </RouterLink>
  </div>
</template>
<style scoped>
.days{display:flex;gap:6px;margin:12px 0}
a{border-radius:10px;flex:1;background:#202532;display:grid;place-items:center;height:44px;font-weight:650;font-size:14px}
.done{background:#7364b1;color:white}
a:last-child{box-shadow:inset 0 0 0 1px var(--mint)}
</style>
