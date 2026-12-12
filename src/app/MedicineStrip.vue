<script setup lang="ts">
import {computed} from 'vue'
import { selected } from './calendar'
import { shift } from '../shared/calendar'
import {cells} from './medicine-view'
const props=defineProps<{id?:string}>()
const week=computed(()=>cells(shift(selected.value,-6),7,props.id))
</script>
<template>
  <span class="med-strip"><span v-for="d in week" :key="d.date" :aria-label="d.label" :title="d.label" :class="d.state">{{Number(d.date.slice(-2))}}</span></span>
</template>
<style>
.med-strip{display:grid;grid-template-columns:repeat(7,1fr);gap:var(--cell-gap,4px);width:100%;max-width:180px}
.med-strip span{display:grid;place-items:center;aspect-ratio:1;border-radius:4px;font-size:var(--cell-font,10px)}
.med-strip span:last-child,.med-calendar .chosen{outline:1px solid var(--mint);outline-offset:-1px}
:is(.med-strip,.med-calendar) .full{background:#7362b6;color:white}
:is(.med-strip,.med-calendar) .partial{background:linear-gradient(135deg,#7362b6 50%,#343047 50%);color:white}
:is(.med-strip,.med-calendar) .empty{background:#512d39;color:#ffc1c7}
:is(.med-strip,.med-calendar) .off{background:#242938;color:var(--soft)}
:is(.med-strip,.med-calendar) .future{background:transparent;border:1px dashed #555b70;color:var(--soft)}
</style>
