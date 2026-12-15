# Звуки партии V0.7.8i1

Все исходные записи опубликованы по [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Ссылки ниже ведут на страницы авторов и материалов с указанием лицензии. Мелодический рисунок фанфары и оркестровые партии собраны для этой мастерской из отдельных нот.

| Источник | Автор | Использование | Лицензия |
| --- | --- | --- | --- |
| [VS Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios, запись Sam Gossner и Simon Dalzell, нарезка Elan Hickler / Soundemote | Труба, валторна, тромбон, скрипки, большой барабан, гонг, тарелки, колокольчики | [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE) |
| [Accours RC300 vx - 1](https://freesound.org/people/johntrap/sounds/847436/) | johntrap | Победа B. Короткие фрагменты многослойной записи голоса самого автора, сведённые в хоровой аккорд | CC0 1.0 |
| [Ветер в ветвях кипариса](https://freesound.org/people/felix.blume/sounds/655510/) | Félix Blume | Появление A/B, гибель B/C. Использованы фрагменты первых 8 секунд | CC0 1.0 |
| [stone falls and breaks low pitch.aiff](https://freesound.org/people/SoundCollectah/sounds/109360/) | SoundCollectah | Удар, раскол, осыпающиеся камни и схлопывание | CC0 1.0 |
| [smashing glass.wav](https://freesound.org/people/mgamabile/sounds/440773/) | mgamabile | Появление A/B, гибель A/C. Студийная запись разбитой бутылки | CC0 1.0 |

## Использованные файлы VSCO

- Медные духовые и струнные — `Sum_SHTrumpet_sus_G3_v3_rr1.wav`, `Sum_SHTrumpet_stac_G3_v3_rr1.wav`, `MOHorn_sus_F2_v3_1.wav`, `tenortbn_sus_F1_v3_1.wav`, `VlnEns_susVib_A3_v2.wav`.
- Ударные — `BDrumNewhit_v6_rr1_Sum.wav`, `bassdrum_rub1_v1.wav`, `gongHit_mf.wav`, `cymbal-crash1_mp_rr1.wav`, `susCymb1-cresc-Short_v1.wav`.
- Колокольчики — `BellTree_Stroke1_v1_Sum.wav`, `NepaleseBells/fx1_short_r02_main.wav`.

## Сведение и воспроизведение

Для звуков Freesound использованы фрагменты HQ MP3. Монтаж включает фильтрацию, транспонирование отдельных нот, огибающие, реверс, панорамирование и короткие стереоотражения. Варианты появления C и победы C используют натуральные колокольчики. В победе B слышен голос одного исполнителя в нескольких наложениях.

Банк `match.mp3` содержит девять основных стереофрагментов и три акцента. Формат MP3, 32 кГц, 96 кбит/с. Перед каждым фрагментом оставлено 60 мс тишины. Временные границы в `matchSound.ts` включают 6 мс до атаки. Одна шкала времени выдаёт события для обоих героев. Скорость анимации определяет момент акцента без изменения скорости аудио.
