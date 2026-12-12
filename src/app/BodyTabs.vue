<template>
  <div class="tabs" role="group" aria-label="Разделы тела">
    <RouterLink to="/body">Сводка</RouterLink>
    <RouterLink to="/body/sleep">Сон</RouterLink>
    <RouterLink to="/body/wellbeing">Самочувствие</RouterLink>
    <RouterLink to="/body/weight">Вес</RouterLink>
    <RouterLink to="/body/workouts">Тренировки</RouterLink>
    <RouterLink to="/body/medicine">Лекарства</RouterLink>
    <RouterLink to="/body/meditation">Медитация</RouterLink>
    <RouterLink to="/body/ocd">ОКР</RouterLink>
  </div>
</template>
<style scoped>
.tabs{display:flex;gap:6px}
.tabs>*{display:grid;place-items:center;border-radius:11px;color:var(--soft);background:var(--panel)}
.tabs [aria-current]{color:var(--mint);background:#19312e}
.tabs {
  margin-top: 10px;
  flex-wrap: wrap;
  font-size: clamp(10px, 3.1vw, 12px);
  font-weight: 600;
}
.tabs > * {
  flex: 1 0 18%;
  min-height: 40px;
  padding-inline: 0;
}
.tabs > *:nth-child(1) {
  flex-basis: 21%;
}
.tabs > *:nth-child(2) {
  flex-basis: 15%;
}
.tabs > *:nth-child(3) {
  flex-basis: 35%;
}
.tabs > *:nth-child(5) {
  flex-basis: 26%;
}
.tabs > *:nth-child(6),
.tabs > *:nth-child(7) {
  flex-basis: 24%;
}
</style>
