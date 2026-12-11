<template>
  <div class="activity-tabs" role="group" aria-label="Виды активности">
    <RouterLink :to="{ name: 'activity' }">План</RouterLink>
    <RouterLink :to="{ name: 'habits' }">Привычки</RouterLink>
    <button disabled>История</button>
  </div>
</template>

<style scoped>
.activity-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.activity-tabs>*{display:grid;place-items:center;min-height:40px;padding:0 4px;border-radius:12px;background:var(--panel);color:var(--soft);font-size:13px;font-weight:600}
.activity-tabs [aria-current]{background:var(--habits-accent-panel,#29233e);color:var(--purple)}
.activity-tabs :disabled{cursor:default;opacity:1}
</style>
