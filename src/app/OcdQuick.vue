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
const level=computed(()=>currentRating.value?currentRating.value.score+' / 100':'Нет отметки')
const dialog=ref<HTMLDialogElement>()
const editing=ref(false)
watch(local,()=>dialog.value?.close())
</script>
<template>
  <component :is="summary?'section':'div'" :class="summary?'summary-card ocd-card':'metric today-ocd'">
    <RouterLink to="/body/ocd">
      <div v-if="!summary" class="today-row">
        <UiIcon name="repeat"/>
        <div class="copy">ОКР<span class="detail">Сегодня · {{level}}</span></div>
      </div>
      <template v-else>
        <b>ОКР</b>
        <strong>{{level}}</strong>
      </template>
      <span :class="{trend:!summary}">
        <span class="ocd-strip">
          <span v-for="d in week" :key="d.date" :class="d.state" :style="summary?d.style:{'--score':d.score??0}" :aria-label="d.label" :title="d.label">{{d.score??'–'}}</span>
        </span>
        <span class="average">{{summary?'За 7 дней · ':'Ср. '}}{{averageText(ocdWeek.average)}}{{summary?'':' / 100'}}</span>
      </span>
    </RouterLink>
    <button :class="{'today-action':!summary}" aria-label="Оценить ОКР" @click="editing=true;dialog?.showModal()">
      <template v-if="summary">{{currentRating?'Изменить':'Оценить'}}</template>
      <UiIcon v-else name="scale"/>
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
.today-ocd a{display:block}
.today-ocd .today-row{min-height:44px;padding-right:54px}
.today-ocd .today-row svg{flex:none}
.today-ocd button{position:absolute;right:0;top:8px}
.today-ocd .ocd-strip .rated{background:rgb(189 49 77 / calc(var(--score) * 1%))}
.today-ocd .ocd-strip .zero{background:none;box-shadow:inset 0 0 0 1px var(--edge)}
.today-ocd .ocd-strip span:last-child{outline-color:#e54b63;outline-offset:-1px}
.ocd-card a>span{display:contents}
.ocd-strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cell-gap,4px);margin-top:auto}

.ocd-strip span{display:grid;place-items:center;font-size:var(--cell-font,10px);border-radius:4px;min-height:20px;line-height:1}
.ocd-strip span:last-child{outline:1px solid var(--mint)}
.ocd-card .average{color:var(--soft);font-size:11px}
@media(max-width:375px){.ocd-card{--cell-font:8px}}
</style>
