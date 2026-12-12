export const activity={tasks:'Дела',habits:'Привычки',goals:'Цели',stages:'Этапы',timers:'Таймеры'}
export const body={sleep:'Сон',wellbeing:'Самочувствие',weight:'Вес',workouts:'Тренировки',medicine:'Лекарства',meditation:'Медитация',ocd:'ОКР'}
export const categories={...activity,...body}
export type Category=keyof typeof categories
export type RecordRow={
  key:string,title:string,detail:string,date?:string,
  edit?:()=>void,extra?:{label:string,run:()=>void}[]
}
