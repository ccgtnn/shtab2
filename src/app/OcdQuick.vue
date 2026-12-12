<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import UiIcon from '../shared/ui/UiIcon.vue'
import { selected } from './calendar'
import { shift } from '../shared/calendar'
import {local} from './history'
import {cells,currentRating,ocdWeek,averageText} from './ocd-view'
import OcdEditor from './OcdEditor.vue'
defineProps<{summary?:boolean}>()
const week=computed(()=>cells(shift(selected.value,-6),7))
const dialog=ref<HTMLDialogElement>()
const editing=ref(false)
watch(local,()=>dialog.value?.close())
</script>
<template>
  <component :is="summary?'section':'div'" :class="summary?'summary-card ocd-card':'metric today-ocd'">
    <RouterLink to="/body/ocd">
      <span v-if="!summary" class="icon"><UiIcon name="repeat"/></span>
      <b>ОКР</b>
      <strong>{{currentRating?currentRating.score+' / 100':'Нет отметки'}}</strong>
      <span class="ocd-strip">
        <span v-for="d in week" :key="d.date" :class="d.state" :style="d.style" :aria-label="d.label" :title="d.label">{{d.score??'–'}}</span>
      </span>
      <span class="average">За 7 дней · {{averageText(ocdWeek.average)}}</span>
    </RouterLink>
    <button aria-label="Оценить ОКР" @click="editing=true;dialog?.showModal()">
      <template v-if="summary">{{currentRating?'Изменить':'Оценить'}}</template>
      <UiIcon v-else :name="currentRating?'pencil':'plus'"/>
    </button>
  </component>
  <dialog ref="dialog" data-revision-guard @close="editing=false">
    <h2>Отметить уровень ОКР</h2>
    <OcdEditor v-if="editing" quick @close="dialog?.close()"/>
  </dialog>
</template>
<style scoped>
dialog{max-height:92dvh;overflow-wrap:anywhere}
.today-ocd{position:relative;--tone:#c0a3ff}
.today-ocd a{display:grid;grid-template-columns:36px 1fr auto;gap:2px 9px;align-items:center}
.icon{grid-row:1/3}
.today-ocd b,.today-ocd strong{grid-column:2}
.today-ocd strong{font-size:13px;font-weight:400;color:var(--soft)}
.today-ocd button{position:absolute;right:0;top:12px;padding:0}
.ocd-strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cell-gap,4px);margin-top:auto}
.today-ocd .ocd-strip{grid-column:1/3;margin-top:12px}
.ocd-strip span{display:grid;place-items:center;font-size:var(--cell-font,10px);border-radius:4px;min-height:20px;line-height:1}
.ocd-strip span:last-child{outline:1px solid var(--mint)}
.average{color:var(--soft);font-size:11px}
.today-ocd .average{margin-top:12px}
@media(max-width:375px){.today-ocd .ocd-strip,.today-ocd .average{grid-column:1/-1}.today-ocd .average{margin-top:4px}.ocd-card .ocd-strip{--cell-font:8px}}
</style>
