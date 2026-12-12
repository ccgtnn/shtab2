<script setup lang="ts">
import {ref} from 'vue'
import UiIcon from '../shared/ui/UiIcon.vue'
import MeditationEditor from './MeditationEditor.vue'
import MeditationStrip from './MeditationStrip.vue'
import {practiceDay,practiceWeek} from './meditation-view'
defineProps<{summary?:boolean}>()
const editing=ref(false)
</script>
<template>
  <section v-if="summary" class="summary-card practice-card">
    <RouterLink to="/body/meditation">
      <b>Медитация</b><strong>{{practiceDay?practiceDay+' мин':'Нет записи'}}</strong>
      {{practiceWeek.minutes}} мин за неделю
      <MeditationStrip/>
    </RouterLink>
    <button @click="editing=true">Записать</button>
  </section>
  <div v-else class="metric today-practice">
    <div class="line">
      <RouterLink to="/body/meditation"><span class="icon"><UiIcon name="lotus"/></span>
        <div class="caption">Медитация<p>{{practiceDay?practiceDay+' мин':'Нет записи'}}</p></div>
      </RouterLink>
      <button aria-label="Записать медитацию" @click="editing=true"><UiIcon name="plus"/></button>
    </div>
    <div class="trend"><MeditationStrip/><p>За 7 дн. · {{practiceWeek.minutes}} мин</p></div>
  </div>
  <MeditationEditor v-if="editing" @close="editing=false"/>
</template>
<style scoped>
.today-practice{--tone:var(--blue)}
.today-practice a{display:flex;align-items:center;gap:10px;flex:1}
.trend{display:flex;align-items:center;gap:8px;margin-top:8px;--cell-gap:4px;--cell-font:10px}
.trend span{flex:1}.trend p{font-size:11px}
.practice-card{--cell-font:10px}
.practice-card .practice-strip{margin-top:auto}
@media(max-width:375px){.trend{display:grid}.practice-card{--cell-font:8px}}
</style>
