<script setup lang="ts">
import {computed} from 'vue'
import {exercises} from './history'
import {strip} from './strength-view'
const props=defineProps<{date:string,compact?:boolean}>()
const days=computed(()=>strip(exercises.value,props.date))
</script>
<template>
  <div class="days" :class="{compact}" aria-label="Тренировки за семь дней">
    <RouterLink v-for="day in days" :key="day.date" :class="{done:day.done}"
      :to="'/body/workouts/session/'+day.date" :aria-label="day.date+(day.done?' · Тренировка':' · Нет тренировки')">
      {{compact?(day.done?'✓':'–'):Number(day.date.slice(-2))}}
    </RouterLink>
  </div>
</template>
<style scoped>
.days{display:flex;gap:6px;margin:12px 0}
a{border-radius:10px;flex:1;background:#202532;display:grid;place-items:center;height:44px;font-weight:650;font-size:14px}
.done{background:var(--mint);color:#10352e;font-weight:800}
a:last-child{box-shadow:inset 0 0 0 1px var(--mint)}
.compact{position:relative;flex:1;max-width:170px;gap:4px;margin:0}
.compact a{height:21px;min-height:21px;line-height:16px;border-radius:5px;font-size:11px}
.compact a:not(.done){background:#0d201f;color:#d0f3e9;border:1px solid #4b756c}
.compact a:last-child{border-color:var(--mint)}
</style>
