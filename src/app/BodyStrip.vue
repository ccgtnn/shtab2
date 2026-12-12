<script setup lang="ts">
import { heat, type HeatDay } from './body-summary'
import { points } from '../shared/format'
defineProps<{days:HeatDay[],compact?:boolean}>()
</script>
<template>
  <div class="strip">
    <i v-for="d in days" :key="d.date" :data-date="d.date"
       :title="d.date+' · '+(d.value!==null?points(d.value):d.record?'без оценки':'нет записи')"
       :style="{background:heat(d.value,d.record,compact)}" :class="{bright:compact&&d.value!==null&&d.value>=9}">{{d.value===null&&d.record?'·':points(d.value)}}</i>
  </div>
</template>
<style scoped>
.strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cell-gap,3px);font-variant-numeric:tabular-nums}
i{font:500 var(--cell-font,9px)/var(--cell-height,18px) system-ui;color:#fff;text-align:center;border-radius:5px;white-space:nowrap}
i:last-child{outline:1px solid #c6cfdf;outline-offset:-1px}
.bright{color:#112a22}
</style>
