<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import BodyHeatGrid from './BodyHeatGrid.vue'
import { selected } from './calendar'
import { label } from '../shared/format'
import {averageText,cells,currentRating,ocdWeek,period,tint} from './ocd-view'
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
const month=computed(()=>period(30))
</script>
<template>
  <dialog ref="dialog" data-revision-guard @cancel.prevent="$emit('close')">
    <button aria-label="К ОКР" @click="$emit('close')">‹ ОКР</button>
    <h2>Тепловая карта ОКР</h2>
    <section>
      <div class="line"><b>Оценки по дням</b><p>12 недель</p></div>
      <BodyHeatGrid grid-class="ocd-grid" :cells="cells"/>
      <div class="ocd-scale">
        <span>0 <i v-for="n in [0,25,50,75,100]" :key="n" :style="tint(n)" :class="n?'rated':'zero'"/> 100</span>
        <span><i class="empty"/> Нет отметки</span><span><i class="future"/> Будущее</span>
      </div>
    </section>
    <section>
      <b>{{label(selected)}} · {{currentRating?currentRating.score+' / 100':'Нет отметки'}}</b>
      <div class="ocd-stats" v-for="[days,data] in [[7,ocdWeek],[30,month]] as const" :key="days">
        <div class="line">{{days}} дней <b>Среднее {{averageText(data.average)}}</b></div>
        <p>Мин. {{data.min??'—'}} · Макс. {{data.max??'—'}} · Заполнено {{data.count}} из {{days}}</p>
      </div>
    </section>
  </dialog>
</template>
<style scoped>
dialog{background:var(--bg);max-height:92dvh;overscroll-behavior:contain;padding:12px}
h2{font-size:clamp(21px,6vw,26px)}button{background:none;color:var(--mint);padding:0}
section{padding:12px;margin-top:12px}
.ocd-scale{display:flex;flex-wrap:wrap;color:var(--soft);gap:9px;margin-top:15px;font-size:11px}
i{display:inline-block;width:12px;height:11px;border-radius:3px;margin-inline:1px}
.ocd-stats{margin-top:10px;border-top:1px solid var(--edge);font-size:14px}
</style>
