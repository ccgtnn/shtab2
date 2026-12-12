<script setup lang="ts">
import {computed} from 'vue'
import {trainingDates} from '../modules/workouts'
import { selected } from './calendar'
import {exercises} from './history'
import StrengthStrip from './StrengthStrip.vue'
const recorded=computed(()=>trainingDates(exercises.value,selected.value,selected.value).length>0)
</script>
<template>
  <section>
    <h2>Силовые тренировки</h2>
    <StrengthStrip :date="selected"/>
    <div class="links">
      <RouterLink :to="'/body/workouts/session/'+selected">{{recorded?'Открыть':'Добавить'}} тренировку</RouterLink>
      <RouterLink :to="'/body/workouts/history/'+selected">История и статистика</RouterLink>
    </div>
  </section>
</template>
<style scoped>
section{padding:10px 14px; background:#19312e;border-color:#345451}
h2{margin-bottom:0;font-size:17px}
section :deep(.days){margin:6px 0}
.links{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.links a{min-height:44px;display:grid;place-items:center;text-align:center;border-radius:12px;background:#27453e;color:var(--mint);font-size:12px;font-weight:600;padding:5px}
</style>
