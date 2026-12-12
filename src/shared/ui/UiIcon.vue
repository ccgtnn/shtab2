<script setup lang="ts">
const paths = {
  calendarArrow:'M7 3v4m10-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 15.5h8m-3-3 3 3-3 3',
  today:'M12 2a10 10 0 1 1-0.01 0 M12 6v6l4 2',
  activity:'M5 20V10m7 10V4m7 16v-7',
  body:'M2 9v6m4-9v12m12-12v12m4-9v6M6 12h12',
  finance:'M20 8V6H5a2 2 0 0 1 0-4h12v4M3 4v14a2 2 0 0 0 2 2h15v-4m1-5h-5v4h5z',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8m-2-5h4l.7 2.5 2 .9 2.3-.9 2 3.5-1.6 1.9v2.2l1.6 1.9-2 3.5-2.3-.9-2 .9L14 21h-4l-.7-2.5-2-.9-2.3.9-2-3.5 1.6-1.9v-2.2L3 9l2-3.5 2.3.9 2-.9z',
  pencil:'M4 20l4.5-1 11-11a2.5 2.5 0 0 0-3.5-3.5l-11 11L4 20zm10-13 3 3',
  check:'M4 12l5 5L20 6', plus:'M12 4v16M4 12h16', left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  heart:'M12 21C-6 10 6 0 12 7c6-7 18 3 0 14M4 12h5l2-3 2 6 2-3h5',
  pill:'M4 12l8-8a5.65 5.65 0 0 1 8 8l-8 8a5.65 5.65 0 0 1-8-8M8 8l8 8',
  lotus:'M12 20Q2 19 2 9q9 0 10 11Q22 19 22 9q-9 0-10 11M8 11q0-5 4-8 4 3 4 8',
  repeat:'M4 11a8 8 0 0 1 14-5l2 3m0-5v5h-5M20 13a8 8 0 0 1-14 5l-2-3m0 5v-5h5'
}
defineProps<{name:keyof typeof paths}>()
</script>
<template>
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name]"/></svg>
</template>
