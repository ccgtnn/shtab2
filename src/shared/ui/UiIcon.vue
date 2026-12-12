<script setup lang="ts">
import sprite from './icons.svg?no-inline'

// Размеры исходных кадров в спрайте. Цвет навигации наследуется от ссылки.
const sizes = {
  play:20, pause:26, star:16, today:19, activity:19, body:19, finance:19, settings:21,
  left:22, right:22, calendarArrow:19, pencil:19,
  heart:36, pill:36, lotus:36, repeat:36, habit:36,
  add:24, plus:22, check:24, circle:24, ring:24, rate:22, scale:22
} as const
defineProps<{name:keyof typeof sizes}>()
</script>
<template>
  <svg :width="sizes[name]" :height="sizes[name]" aria-hidden="true" focusable="false">
    <use :href="sprite+'#'+name"/>
  </svg>
</template>
