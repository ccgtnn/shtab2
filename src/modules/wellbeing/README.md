## Самочувствие

wellbeing.create/restore(rows, input), edit(rows, id, input), remove(rows, id) возвращают новый массив. on ищет по дате. Одна запись на дату и UUID. Правка заменяет все поля.

score для metrics усредняет заполненные mood, energy, physical, effectiveness (0–10, включая ноль). notes и symptoms не учитываются. Старый overall даёт только общую rating. wellbeingPeriod(rows, end, period) возвращает дни, средние по каждому полю и среднее дневных итогов без округления. Пропуски дают null. Покрытие учитывает и дни только с заметками. Период — 7/14/30 дней или дата начала, включая обе границы.

eveningAvailable(date, today, time) принимает местное время HH:mm. Прошлые дни доступны всегда, сегодняшний с 19:00. Запись от этой подсказки не зависит.
