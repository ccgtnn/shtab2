<script setup lang="ts">
const editing=defineModel<boolean>({required:true})
</script>

<template>
  <button type="button" role="switch" :aria-checked="editing" @click="editing=!editing">
    Правка <span aria-hidden="true"/>
  </button>
</template>

<style scoped>
button[role=switch]{display:flex;align-items:center;justify-content:center;gap:7px;flex:none;width:105px;padding:0;border-radius:11px;background:var(--panel);color:inherit;font-size:12px}
span{width:32px;height:18px;padding:3px;border-radius:9px;background:#373c4b}
span::before{content:'';display:block;width:12px;height:12px;border-radius:50%;background:#aeb6c9}
[aria-checked=true] span{background:var(--purple)}
[aria-checked=true] span::before{transform:translateX(14px);background:#29233e}
@media(max-width:360px){button[role=switch]{width:91px}}
</style>
