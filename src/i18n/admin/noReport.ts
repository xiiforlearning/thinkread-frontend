import { defineDict } from '../t';

export const noReportDict = defineDict({
  ru: {
    title: 'No report',
    subtitle:
      'Кто не выполнил недельную норму. Только учёт: студентам и родителям ничего не уходит',
    thisWeek: 'Эта неделя',
    lastWeek: 'Прошлая неделя',
    finalNote: 'Итог недели {week}: не выполнили норму {n} из {total}.',
    runningNote:
      'Неделя {week} ещё идёт: закрыто {closed} из {windows} окон. В списке те, кто уже не успевает: {n} из {total}.',
    nothingYet: 'Первое окно недели ещё не закрылось, отстающих пока нет.',
    empty: 'Все выполнили норму.',
    colStudent: 'Студент',
    colGroup: 'Группа',
    colReading: 'Чтение',
    colListening: 'Аудио',
    colPresentation: 'Презентация',
    markDate: 'Дата отметки',
    never: 'ещё не делал',
    lastDone: 'сделана {date}',
    doneTotal: 'всего {n}',
    assignedOn: 'назначена на {date}',
    assign: 'Назначена',
    done: 'Сделана',
    undo: 'Отменить отметку',
  },
  en: {
    title: 'No report',
    subtitle:
      'Who did not meet the weekly norm. Bookkeeping only: nothing is sent to students or parents',
    thisWeek: 'This week',
    lastWeek: 'Last week',
    finalNote: 'Final for the week of {week}: {n} of {total} did not meet the norm.',
    runningNote:
      'The week of {week} is running: {closed} of {windows} windows are closed. Listed are those already behind: {n} of {total}.',
    nothingYet: 'The first window of the week is still open: nobody is behind yet.',
    empty: 'Everyone met the norm.',
    colStudent: 'Student',
    colGroup: 'Group',
    colReading: 'Reading',
    colListening: 'Listening',
    colPresentation: 'Presentation',
    markDate: 'Date of the mark',
    never: 'none yet',
    lastDone: 'done {date}',
    doneTotal: '{n} in total',
    assignedOn: 'assigned for {date}',
    assign: 'Assigned',
    done: 'Done',
    undo: 'Take the mark back',
  },
});
