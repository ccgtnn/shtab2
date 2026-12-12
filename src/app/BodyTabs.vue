<template>
  <div class="tabs" role="group" aria-label="Разделы тела">
    <div class="overview">
      <RouterLink to="/body">Сводка</RouterLink>
      <RouterLink to="/body/sleep">Сон</RouterLink>
      <RouterLink to="/body/wellbeing">Самочувствие</RouterLink>
      <RouterLink to="/body/weight">Вес</RouterLink>
    </div>
    <div class="practice">
      <RouterLink to="/body/workouts">Тренировки</RouterLink>
      <RouterLink to="/body/medicine">Лекарства</RouterLink>
      <RouterLink to="/body/meditation">Медитация</RouterLink>
      <RouterLink to="/body/ocd">ОКР</RouterLink>
    </div>
  </div>
</template>
<style scoped>
.tabs{display:grid;gap:6px;margin-top:10px;font-size:clamp(10px,3.1vw,12px);font-weight:600;line-height:16px}
.overview{display:grid;gap:7px;grid-template-columns:77fr 55fr 126fr 71fr}
.practice{display:grid;gap:6px;grid-template-columns:94fr 89fr 87fr 62fr}
a{display:grid;place-items:center;min-height:40px;border-radius:10px;color:var(--soft);background:var(--panel)}
a[aria-current]{color:var(--mint);background:#19312e}
</style>
