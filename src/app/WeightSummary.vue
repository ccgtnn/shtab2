<script setup lang="ts">
import {computed} from 'vue'
import {measurements} from './history'
import { selected } from './calendar'
import { label } from '../shared/format'
import {deltaText,kilograms} from './weight-view'
import {weightSummary} from './body-summary'
import type {Weight} from '../modules/weight'

defineProps<{summary?:boolean}>()
defineEmits<{edit:[row:Weight|null]}>()
const data=computed(()=>weightSummary(measurements.value,selected.value))
const last=computed(()=>data.value.last)
const stamp=(date:string)=>label(date,{day:'numeric',month:'short',year:date.slice(0,4)!==selected.value.slice(0,4)?'numeric':undefined})
</script>
<template>
  <section class="weight-card" :class="{'summary-card':summary}">
    <RouterLink to="/body/weight" aria-label="Вес и история измерений">
      <div class="row">
        <b>Вес</b>
        <strong>{{last?kilograms(last.row.grams)+' кг':'Нет измерений'}}</strong>
      </div>
      <div class="details">
        <span v-if="!summary || last?.delta==null">{{last?'Замер '+stamp(last.row.date):'За последние 30 дней'}}</span>
        <span v-if="last?.delta!=null">{{deltaText(last.delta)}} к предыдущему</span>
      </div>
      <div class="month" aria-label="Измерения за 30 дней">
        <i v-for="d in data.days" :key="d.date" :data-date="d.date" :class="{measured:d.record}" :title="d.date"/>
      </div>
      <div v-if="summary" class="dates">{{stamp(data.days[0]!.date)}} – {{stamp(selected)}}</div>
    </RouterLink>
    <button v-if="summary" @click="$emit('edit',last?.row.date===selected?last.row:null)">
      {{last?.row.date===selected?'Изменить вес':'Записать вес'}}
    </button>
  </section>
</template>
<style scoped>
.row,.dates,.details{display:flex;align-items:baseline;justify-content:space-between;gap:4px;flex-wrap:wrap}
.details,.dates{color:var(--soft);font-size:12px}
.month{display:grid;grid-template-columns:repeat(30,minmax(0,1fr));gap:2px;margin-top:7px}
i{height:6px;border-radius:2px;background:#2c3242}
.measured{background:var(--mint)}
.weight-card:not(.summary-card){border-top:1px solid var(--edge);border-radius:0;padding:12px 0 0;margin-top:12px;border-inline:none;border-bottom:none}
.weight-card:not(.summary-card) .row{font-size:14px}
.weight-card:not(.summary-card) strong{font-size:13px}
.summary-card .row{display:grid;gap:7px;line-height:16px}
.summary-card .details{font-size:11px}
.summary-card .month{margin-top:auto;gap:1px}
.summary-card i{height:4px}
.summary-card .dates{margin-top:-5px;font-size:10px;line-height:12px}
</style>
