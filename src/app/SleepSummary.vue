<script setup lang="ts">
import {computed} from 'vue'
import {duration,nightRating} from '../modules/sleep'
import { selected } from './calendar'
import {nights} from './history'
import { label, lengthText, points } from '../shared/format'
import { times } from './sleep-view'
import {sleepSummary} from './body-summary'
import BodyStrip from './BodyStrip.vue'

const summary=computed(()=>sleepSummary(nights.value,selected.value))
const night=computed(()=>summary.value.last)
defineEmits<{edit:[]}>()
</script>
<template>
  <section class="summary-card sleep-card">
    <RouterLink to="/body/sleep">
      <b>Сон</b>
      <strong>{{night?lengthText(duration(night)):'Нет записей'}}</strong>
      <span v-if="night">
        <template v-if="night.date!==selected">{{label(night.date,{day:'numeric',month:'short'})}} · </template>
        <template v-if="night.kind==='interval'">{{times(night).bed}} → {{times(night).wake}}</template>
        <template v-else>Только длительность</template>
        <template v-if="nightRating(night)!==null"> · {{points(nightRating(night))}} / 10</template>
      </span>
      <span v-else>За последние 7 дней</span>
      <BodyStrip :days="summary.days"/>
    </RouterLink>
    <button @click="$emit('edit')">{{night?.date===selected?'Изменить':'Записать сон'}}</button>
  </section>
</template>
