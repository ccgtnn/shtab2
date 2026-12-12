<script setup lang="ts">
import {computed} from 'vue'
import { selected } from './calendar'
import {exercises} from './history'
import {dailyWorkouts} from './workout-summary'
import UiIcon from '../shared/ui/UiIcon.vue'
const day=computed(()=>dailyWorkouts(exercises.value,selected.value))
</script>
<template>
  <div class="today-workouts">
    <RouterLink to="/body/workouts">
      <span class="icon"><UiIcon name="body"/></span>
      <div class="caption">Тренировки
        <p>Отжимания {{day.pushups??'—'}} · Приседания {{day.squats??'—'}}</p>
      </div>
    </RouterLink>
    <RouterLink class="session" :class="{done:day.trained}" :to="'/body/workouts/session/'+selected">
      Силовая {{day.trained?'✓':'—'}}
    </RouterLink>
  </div>
</template>
<style scoped>
.today-workouts,a{display:flex;align-items:center;gap:9px;min-width:0}
.today-workouts{border-top:1px solid var(--edge);margin-top:12px;padding-top:12px;--tone:var(--mint)}
a{min-height:44px;flex:1}
.icon{flex:none}
.caption{min-width:0;font-size:14px}
p{font-size:12px}
.session{flex:none;font-size:12px;border-radius:11px;background:#222734;color:var(--soft);padding:0 9px}
.done{background:#19312e;color:var(--mint)}
</style>
