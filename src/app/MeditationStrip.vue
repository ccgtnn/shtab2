<script setup lang="ts">
import {computed} from 'vue'
import { selected } from './calendar'
import { shift } from '../shared/calendar'
import {practiceCells} from './meditation-view'
const cells=computed(()=>practiceCells(shift(selected.value,-6),7))
</script>
<template>
  <span class="practice-strip">
    <span v-for="cell in cells" :class="cell.state" :key="cell.date" :title="cell.label" :aria-label="cell.label" :data-wide="(cell.value??0)>99">{{cell.value??'–'}}</span>
  </span>
</template>
<style>
.practice-strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cell-gap,6px)}
.practice-strip span{display:grid;place-items:center;font-size:var(--cell-font,12px);min-height:1.8em;aspect-ratio:1.18;border-radius:5px;width:100%;font-weight:600;line-height:1.1}
.practice-strip [data-wide=true]{font-size:min(var(--cell-font,11px),10px);aspect-ratio:auto}
:is(.practice-strip,.practice-grid) .short{background:#295249;color:white}
:is(.practice-strip,.practice-grid) .long{background:#66aa99;color:#091d1b}
:is(.practice-strip,.practice-grid) .empty{background:#222735;color:var(--soft)}
:is(.practice-strip,.practice-grid) .future{background:transparent;border:1px dashed #515b72;color:var(--soft)}
.practice-strip span:last-child,.practice-grid .chosen{outline:1px solid var(--mint);outline-offset:-1px}
</style>
