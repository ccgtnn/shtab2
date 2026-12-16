export const pigments={
  acid:['#bcff64','#488615','#102a12'],ivory:['#fff4d7','#a36c4e','#31182a'],
  ice:['#94ffff','#238baf','#10204a'],ruby:['#ff9385','#ca2028','#43091c'],
  orchid:['#edb5ff','#913dd3','#2d0e4f'],gold:['#fff18f','#dd8511','#482316'],
  jade:['#68ffca','#0c996c','#00392d'],rose:['#ffa6d5','#cc387e','#4a0b36']
} as const
export type Pigment=keyof typeof pigments
export const hues:Record<Pigment,string>={acid:'Лайм',ivory:'Кость',ice:'Лёд',ruby:'Рубин',orchid:'Аметист',gold:'Золото',jade:'Нефрит',rose:'Роза'}
export const motifs={
  poison:{A:'Клыки',B:'Флакон',C:'Змея'},
  rattle:{A:'Череп',B:'Надгробие',C:'Песочные часы'},
  rebirth:{A:'Феникс',B:'Пламя',C:'Вечный круг'}
} as const
const original={
  poison:'M-17 -15 Q-16 4 -7 14 L-4 -6 L0 -2 L4 -6 L7 14 Q16 4 17 -15 Q0 -6 -17 -15 Z M0 1 Q-10 14 0 16 Q10 14 0 1Z',
  rattle:'M-14 1 C-21 -21 21 -21 14 1 Q13 6 9 6 L8 14 H4 V9 H2 V14 H-2 V9 H-4 V14 H-8 L-9 6 Q-13 6 -14 1Z M-11 -4 Q-12 6 -3 2 L-3 -1Z M11 -4 Q12 6 3 2 L3 -1Z M0 2 L-3 7 H3 Z',
  rebirth:'M0 17 Q-8 12 -15 1 L-8 5 L-19 -11 Q-5 -6 -3 3 Q-5 -10 2 -17 L9 -11 L3 -10 Q1 -6 4 3 Q8 -8 19 -11 L8 5 L15 1 Q9 12 0 17Z'
}
export const glyphs={
  poison:{A:original.poison,
    B:'M-8 -18H8V-13H6V-7C22 3 14 17 0 17S-22 3 -6 -7V-13H-8Z M-2 -13V-5L-9 2Q-3 -2 2 1L9 2L2 -5V-13Z M-6 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M2 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    C:'M-14 -7L-8 -15L3 -17C21 -15 18 2 4 5L-4 7Q-9 11 0 12L15 8Q9 17 -3 17C-20 17 -17 3 -6 0L5 -3Q11 -7 4 -10L-2 -6Z M-7 -11L-2 -12L-5 -9Z M-14 -5L-8 -4L-15 1L-14 -2L-19 -1Z'},
  rattle:{A:original.rattle,
    B:'M-16 16V11H-12V-5C-12 -21 12 -21 12 -5V11H16V16Z M-2 -11H2V-6H7V-2H2V7H-2V-2H-7V-6H-2Z',
    C:'M-13 -16H13V-12H11Q11 -6 4 0Q11 6 11 12H13V16H-13V12H-11Q-11 6 -4 0Q-11 -6 -11 -12H-13Z M-7 -12H7L5 -7H-5Z M0 2L-7 12L0 8L7 12Z'},
  rebirth:{A:original.rebirth,
    B:'M-4 17C-19 12 -13 -3 -9 -7Q-9 -1 -5 0Q2 -8 -3 -19Q10 -13 8 -2L12 -6C18 5 11 15 4 17Q10 9 1 1Q1 7 -4 9Q-7 12 -4 17Z',
    C:'M-15 2A15 15 0 0 1 9 -12L14 -16L16 -3L3 -5L6 -8A10 10 0 0 0 -10 2Z M15 1A15 15 0 0 1 -9 12L-14 16L-16 3L-3 5L-6 8A10 10 0 0 0 10 1Z M0 -6L4 0L0 6L-4 0Z'}
}
