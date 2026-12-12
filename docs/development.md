# От экрана к тесту

Маршруты в `src/app/main.ts`. В таблице указаны имена компонентов из `src/app`, модулей с входом `src/modules/<имя>/index.ts`, файлов записи из `src/app` и сценариев `e2e/<имя>.spec.ts`. Тесты домена лежат в модуле. Для связей одного файла достаточно `npm run ctx -- src/app/DayPlan.vue`.

| Раздел и вход UI | Домен | Запись или чтение | Playwright | Что сохранить |
|---|---|---|---|---|
| Сегодня · TodayCountdowns, CountdownEditor | countdowns, shared/wall-time | history.commitCountdown, snapshot-schema, history-migrations | countdowns, storage, task-timers | Схема 13, countdowns отдельно от timers. Момент UTC и зона создания, общие часы только на экране |
| Сегодня · OverviewPage | calendar.ts в app, модули карточек | legacy-days, history | mobile, activity | Общий выбранный день, демо отдельно |
| План, куча, история · DayPlan, TaskTimer | tasks | activity-commands | day-plan, task-timers | Порядок дел, активный сегмент при перезапуске |
| Цели · GoalsPage | goals, tasks | activity-commands | goals | Согласованные ссылки этапов и дел |
| Привычки · HabitsPage, HabitEditorPage, HabitStatsPage, HabitDisciplinePage | habits, discipline | habit-commands | habits, habit-editor, habit-stats | Версия расписания на дату, порядок быстрых отметок |
| Тело · BodySummary | модули показателей | history, чтение | body-summary | Нет второго источника значений |
| Сон · SleepPage | sleep | body-commands | sleep | Исторические окна и старые допустимые пересечения |
| Самочувствие · WellbeingPage | wellbeing, адаптер wellbeing-entry | body-commands | wellbeing | Утро и вечер одной даты |
| Вес · WeightPage | weight | body-commands | weight | Пропуск без подстановки нуля |
| Тренировки · WorkoutsPage, StrengthPage | workouts | workout-commands | home-exercises, strength, workout-integration | Порядок подходов |
| Лекарства · MedicinePage | medicine | medicine-commands | medicine | Старый флаг отдельно от журнала |
| Медитация · MeditationPage | meditation | practice-commands | meditation | Сумма за день из журнала |
| ОКР · OcdPage | ocd | practice-commands | ocd | 0 и 100 допустимы |
| Настройки · SettingsPage, ApplicationPage, InstallStatus | sleep, habits, PWA | /settings, /settings/app | settings, offline, sleep | Общая шестерёнка, без фоновых опросов, блокировка при записи и открытой форме |
| Управление записями · RecordCategories, RecordList, ActivityRecords, BodyRecords | модули выбранной категории | /settings/records/:category, действующие редакторы и команды history | settings, countdowns, storage | 20 строк на страницу, фильтр и страница в маршруте, ревизия редактора |
| Копии · BackupPanel | shared/storage/backup | history.restore | storage | Проверка до замены, публикация после коммита |
| Обновление · InstallStatus | scripts/worker.js | Cache Storage | offline | Полный набор чанков, защита открытых форм |

Общая запись проходит через `history.ts` и `history-store.ts`. В `src/app/history-*.test.ts` выбирай `sync` для гонок и отказов, `repositories` для команд, `integrity` для связей, `migrations` и `backup` для импорта. Шифрование проверяет `src/shared/storage/backup.test.ts`. Граф импортов не показывает переходы по URL и сценарии Playwright.
