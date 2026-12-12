<script setup lang="ts">
import {computed} from 'vue'
import {trainingDates} from '../modules/workouts'
import { selected } from './calendar'
import {exercises} from './history'
import UiIcon from '../shared/ui/UiIcon.vue'
import {shift} from '../shared/calendar'
import {dateRange} from './habits-display'
import StrengthStrip from './StrengthStrip.vue'
const recorded=computed(()=>trainingDates(exercises.value,selected.value,selected.value).length>0)
</script>
<template>
  <section>
    <RouterLink class="session" :aria-label="(recorded?'Открыть':'Добавить')+' тренировку'" :to="'/body/workouts/session/'+selected">
      <UiIcon name="body"/>Силовая тренировка
    </RouterLink>
    <div class="week">
      <StrengthStrip :date="selected" compact/>
      <span>{{dateRange(shift(selected,-6),selected)}}</span>
    </div>
    <RouterLink class="history" aria-label="История и статистика" :to="'/body/workouts/history/'+selected"><UiIcon name="activity"/></RouterLink>
  </section>
</template>
<style scoped>
section{display:grid;grid-template-columns:minmax(0,1fr) 44px;position:relative;background:#19312e;border-color:#345451;padding:9px 5px 9px 16px;align-content:center;min-height:77px}
.session{font-size:14px;font-weight:600;line-height:18px;padding-left:47px}
.session::after{content:"";position:absolute;inset:0 49px 0 0}
.session svg{position:absolute;left:16px;top:50%;transform:translateY(-50%);width:36px;height:36px;padding:8px;background:#27453e;color:var(--mint);border-radius:11px}
.history{grid-column:2;grid-row:1/3;display:grid;place-items:center;color:var(--mint);min-height:44px}
.week{display:flex;align-items:center;gap:10px;margin:5px 0 0 47px;font-size:12px;color:var(--soft)}
.week span{max-width:36%;text-align:right}
@media(max-width:370px){.week{margin-left:0}.session{padding:9px 0 9px 47px}.session svg{top:9px;transform:none}}
</style>
