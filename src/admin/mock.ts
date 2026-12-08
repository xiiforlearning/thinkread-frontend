/**
 * In-memory `AdminApi` for the demo: the school of the design artboards (6 groups,
 * 9 students, 7 flags, 3 teacher lists) with the same rules as the backend —
 * health from silence, one norm per type, quiet flags, owner-only actions.
 */
import { ApiError, type GroupLevel, type Report, type Week, type Word } from '../api/types';
import type {
  AdminApi,
  AdminReport,
  ClassSample,
  SampleNeed,
  AiUsage,
  ChatReply,
  FlagDetail,
  FlagKind,
  FlagStatus,
  FlagDetails,
  FlagView,
  GroupDetail,
  GroupView,
  Health,
  InputView,
  MembershipCheck,
  NoReportTable,
  Overview,
  PresentationMarks,
  ReminderRun,
  ReportFull,
  SettingView,
  StaffMember,
  StudentCard,
  StudentDetail,
  StudentRow,
  WeeklySummary,
  WordListView,
} from './api';

const DAY = 86_400_000;
let seq = 0;
function uid(): string {
  seq += 1;
  return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
}
function delay(ms = 250): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function monday(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
function weeksBack(n: number, now = new Date()): string[] {
  const m = monday(now);
  return Array.from({ length: n }, (_, i) => isoDay(new Date(m.getTime() - i * 7 * DAY)));
}
function daysAgo(n: number, hour = 19): Date {
  const d = new Date(Date.now() - n * DAY);
  d.setHours(hour, 15, 0, 0);
  return d;
}

interface G {
  chatId: number;
  title: string;
  level: GroupLevel;
  members: number;
  teachers: number[];
  good: number;
  warn: number;
  bad: number;
}
const GROUPS: G[] = [
  {
    chatId: -1001,
    title: 'Pre 14:00',
    level: 'PRE_INTERMEDIATE',
    members: 17,
    teachers: [1],
    good: 9,
    warn: 5,
    bad: 3,
  },
  {
    chatId: -1002,
    title: 'Inter 18:00',
    level: 'INTERMEDIATE',
    members: 18,
    teachers: [1],
    good: 11,
    warn: 4,
    bad: 3,
  },
  {
    chatId: -1003,
    title: 'Upper 16:00',
    level: 'UPPER_INTERMEDIATE',
    members: 17,
    teachers: [1, 777],
    good: 13,
    warn: 3,
    bad: 1,
  },
  {
    chatId: -1004,
    title: 'Adv 18:00',
    level: 'ADVANCED',
    members: 15,
    teachers: [1],
    good: 12,
    warn: 2,
    bad: 1,
  },
  {
    chatId: -1005,
    title: 'IELTS I',
    level: 'IELTS',
    members: 15,
    teachers: [777],
    good: 10,
    warn: 4,
    bad: 1,
  },
  {
    chatId: -1006,
    title: 'IELTS II',
    level: 'IELTS',
    members: 14,
    teachers: [1],
    good: 9,
    warn: 3,
    bad: 2,
  },
];

const STAFF: StaffMember[] = [
  {
    telegramUserId: 1,
    name: 'Рустам',
    role: 'OWNER',
    granted: true,
    groups: GROUPS.filter((g) => g.teachers.includes(1)).map((g) => ({
      chatId: g.chatId,
      title: g.title,
    })),
  },
  {
    telegramUserId: 777,
    name: 'Дилшод Усманов',
    role: 'TEACHER',
    granted: true,
    groups: GROUPS.filter((g) => g.teachers.includes(777)).map((g) => ({
      chatId: g.chatId,
      title: g.title,
    })),
  },
];

interface S {
  id: string;
  name: string;
  username: string;
  group: G;
  silent: number;
  r: number;
  l: number;
  words: number;
  learned: number;
  blocked?: boolean;
  /** Weekly [reading, listening] for the 6 recent weeks, newest first (index 0 = this week). */
  history: Array<[number, number]>;
}
const g = (title: string): G => GROUPS.find((x) => x.title === title) as G;
const STUDENTS: S[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Фирдавс Каримов',
    username: 'firdavs_k',
    group: g('Inter 18:00'),
    silent: 15,
    r: 0,
    l: 0,
    words: 31,
    learned: 4,
    history: [
      [0, 0],
      [0, 0],
      [0, 0],
      [1, 1],
      [3, 2],
      [3, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'Бобур Алиев',
    username: 'bobur',
    group: g('IELTS II'),
    silent: 12,
    r: 0,
    l: 0,
    words: 58,
    learned: 12,
    blocked: true,
    history: [
      [0, 0],
      [0, 0],
      [1, 0],
      [2, 1],
      [3, 3],
      [3, 2],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    name: 'Севара Мирзаева',
    username: 'sevara_m',
    group: g('Pre 14:00'),
    silent: 9,
    r: 1,
    l: 0,
    words: 22,
    learned: 3,
    history: [
      [1, 0],
      [0, 0],
      [1, 1],
      [2, 1],
      [3, 2],
      [2, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    name: 'Нилуфар Тошева',
    username: 'nilufar',
    group: g('Upper 16:00'),
    silent: 3,
    r: 2,
    l: 1,
    words: 47,
    learned: 15,
    history: [
      [2, 1],
      [2, 1],
      [3, 3],
      [3, 2],
      [3, 3],
      [2, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    name: 'Жасур Назаров',
    username: 'jasur_n',
    group: g('Adv 18:00'),
    silent: 4,
    r: 1,
    l: 1,
    words: 90,
    learned: 40,
    history: [
      [1, 1],
      [2, 2],
      [3, 3],
      [3, 2],
      [3, 3],
      [3, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Акмаль Хадиев',
    username: 'akmal_kh',
    group: g('Upper 16:00'),
    silent: 0,
    r: 1,
    l: 0,
    words: 42,
    learned: 9,
    history: [
      [1, 0],
      [3, 3],
      [3, 2],
      [2, 1],
      [3, 3],
      [3, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111107',
    name: 'Малика Юсупова',
    username: 'malika_y',
    group: g('Adv 18:00'),
    silent: 0,
    r: 3,
    l: 2,
    words: 120,
    learned: 64,
    history: [
      [3, 2],
      [3, 3],
      [3, 3],
      [3, 3],
      [3, 3],
      [3, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111108',
    name: 'Тимур Рахимов',
    username: 'timur_r',
    group: g('Upper 16:00'),
    silent: 1,
    r: 2,
    l: 2,
    words: 76,
    learned: 30,
    history: [
      [2, 2],
      [3, 3],
      [3, 2],
      [3, 3],
      [2, 3],
      [3, 3],
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111109',
    name: 'Дильноза Ахмедова',
    username: 'dilnoza',
    group: g('IELTS I'),
    silent: 1,
    r: 2,
    l: 1,
    words: 64,
    learned: 22,
    history: [
      [2, 1],
      [3, 3],
      [3, 2],
      [2, 1],
      [3, 3],
      [3, 3],
    ],
  },
];

function healthOf(s: S, thresholds: { warn: number; bad: number }, archived: boolean): Health {
  if (archived) return 'bad';
  if (s.blocked) return 'bad';
  if (s.silent >= thresholds.bad) return 'bad';
  if (s.silent >= thresholds.warn) return 'warn';
  return 'good';
}

/** The words each demo report added — the API keeps only the count on the report itself. */
const REPORT_WORDS = new Map<string, string[]>();

function reading(d: Date, book: string, pages: number, text: string, words: string[]): AdminReport {
  const id = uid();
  REPORT_WORDS.set(id, words);
  return {
    id,
    type: 'READING',
    method: null,
    sourceTitle: book,
    episode: null,
    pages,
    summary: text,
    firstPassPct: null,
    secondPassPct: null,
    listenCount: null,
    unclearParts: null,
    wordsAdded: words.length,
    noNewWords: false,
    weekStart: isoDay(monday(d)),
    createdAt: d.toISOString(),
    rawText: `прочитал ${pages} страниц ${book}, ${text.toLowerCase()}, слова: ${words.join(', ')}`,
    isForwarded: false,
  };
}
function listening(
  d: Date,
  title: string,
  first: number,
  second: number | null,
  times: number,
  retelling: string,
  words: string[],
  raw?: string,
  forwarded = false,
): AdminReport {
  const id = uid();
  REPORT_WORDS.set(id, words);
  return {
    id,
    type: 'LISTENING',
    method: 'PODCAST_NO_TRANSCRIPT',
    sourceTitle: title,
    episode: null,
    pages: null,
    summary: retelling,
    firstPassPct: first,
    secondPassPct: second,
    listenCount: times,
    unclearParts: null,
    wordsAdded: words.length,
    noNewWords: false,
    weekStart: isoDay(monday(d)),
    createdAt: d.toISOString(),
    rawText:
      raw ??
      `слушал ${title}, с первого раза ${first}%${second ? `, после ${times}-го ${second}%` : ''}, слушал ${times} раз. ${retelling} слова: ${words.join(', ')}`,
    isForwarded: forwarded,
  };
}

/** The words a demo report added, as dictionary rows (deterministic ids per report). */
function wordsOf(r: AdminReport): Word[] {
  return (REPORT_WORDS.get(r.id) ?? []).map((w, i): Word => ({
    id: `${r.id}-w${i}`,
    word: w,
    translation: null,
    example: null,
    cefr: null,
    status: i % 4 === 0 ? 'LEARNED' : 'LEARNING',
    stage: ((i % 3) + 1) as 1 | 2 | 3,
    priority: 'NORMAL',
    source: r.type === 'READING' ? 'READING' : 'PODCAST',
    sourceReportId: r.id,
    sourceListId: null,
    nextDueAt: null,
    createdAt: r.createdAt,
    learnedAt: i % 4 === 0 ? r.createdAt : null,
  }));
}

function stripRaw(r: AdminReport): Report {
  const view: Report & { rawText?: string; isForwarded?: boolean } = { ...r };
  delete view.rawText;
  delete view.isForwarded;
  return view;
}
const byName = (name: string): S => STUDENTS.find((s) => s.name === name) as S;
const REPORTS: Record<string, AdminReport[]> = {};
function add(s: S, ...r: AdminReport[]): void {
  REPORTS[s.id] = [...(REPORTS[s.id] ?? []), ...r];
}
{
  const akmal = byName('Акмаль Хадиев');
  add(
    akmal,
    reading(
      daysAgo(0, 9),
      'Harry Potter and the Philosopher’s Stone',
      15,
      'Про то, как Гарри узнал, что он волшебник',
      ['wand', 'muggle', 'enchanted'],
    ),
    listening(
      daysAgo(2),
      '6 Minute English',
      70,
      88,
      3,
      'The episode was about why we sleep. The hosts said that a short nap helps memory, but long naps make you drowsy.',
      ['drowsy', 'nap'],
    ),
    reading(daysAgo(3), 'Harry Potter and the Philosopher’s Stone', 12, 'Хагрид забирает Гарри', [
      'hut',
      'giant',
      'umbrella',
      'roar',
    ]),
    listening(
      daysAgo(8),
      'Luke’s English Podcast',
      60,
      80,
      2,
      'Luke talked about his trip to Japan, food and trains.',
      ['bullet train', 'etiquette'],
    ),
    reading(daysAgo(10), 'Harry Potter and the Philosopher’s Stone', 14, 'Письма из Хогвартса', [
      'owl',
      'envelope',
    ]),
  );
  const nilufar = byName('Нилуфар Тошева');
  add(
    nilufar,
    listening(
      daysAgo(3),
      'TED Talks Daily',
      100,
      null,
      1,
      'The speaker talked about how small habits change your life. He said that you should start with two minutes a day.',
      ['tiny', 'cue', 'craving'],
      'слушала TED Talks Daily про привычки, с первого раза 100%, слушала 1 раз.\nThe speaker talked about how small habits change your life. He said that you should start with two minutes a day.\nслова: tiny, cue, craving',
    ),
    listening(
      daysAgo(6),
      '6 Minute English',
      65,
      85,
      3,
      'The hosts talked about coffee and how much is safe to drink every day.',
      ['caffeine'],
      'слушала про кофе, с первого раза 65%, после третьего 85. The hosts talked about coffee and how much is safe to drink every day… слова: caffeine',
    ),
    listening(
      daysAgo(10),
      'Luke’s English Podcast',
      60,
      80,
      2,
      'Luke talked about his trip to Japan, food and trains, some words I didn’t know.',
      ['commute'],
      'с первого раза 60%. Luke talked about his trip to Japan, food and trains, some words I didn’t know… слова: commute',
    ),
    reading(daysAgo(4), 'The Alchemist', 11, 'Сантьяго встречает Мелхиседека', [
      'omen',
      'shepherd',
    ]),
    reading(daysAgo(7), 'The Alchemist', 10, 'Начало пути', ['crystal', 'merchant']),
  );
  const firdavs = byName('Фирдавс Каримов');
  add(
    firdavs,
    reading(daysAgo(22), 'The Alchemist', 8, 'Сантьяго продал овец', ['shepherd', 'omen']),
    listening(daysAgo(26), 'Friends', 55, 80, 2, 'Ross and Rachel argued about a letter.', [
      'awkward',
    ]),
  );
  const jasur = byName('Жасур Назаров');
  add(
    jasur,
    listening(
      daysAgo(4),
      'Hidden Brain',
      95,
      null,
      1,
      'The episode explores how an abundance of options paradoxically diminishes satisfaction and leads to decision paralysis.',
      ['abundance', 'paralysis', 'empirical'],
      'Podcast: Hidden Brain — The Paradox of Choice.\nThe episode explores how an abundance of options paradoxically diminishes satisfaction and leads to decision paralysis.\n95% comprehension. Words: abundance, paralysis, empirical.',
    ),
    listening(
      daysAgo(7),
      'Hidden Brain',
      75,
      90,
      2,
      'It was about why we forget dreams, the guest said brain cleans itself at night.',
      ['vivid'],
      'слушал про сон, 75%. It was about why we forget dreams, the guest said brain cleans itself at night, интересно. слова: vivid',
    ),
    reading(daysAgo(10), '1984', 20, 'Уинстон начал дневник', ['telescreen', 'vaporize']),
  );
  const sevara = byName('Севара Мирзаева');
  add(
    sevara,
    listening(
      daysAgo(5),
      'The Great Race',
      60,
      85,
      2,
      'Первое прослушивание ~60%, второе без текста ~85%.',
      ['stubborn', 'resourceful'],
      '#подкастTheGreatRace\nПервое прослушивание: ~60%\nВторое без текста: ~85%\nСколько раз: 2\nНовые слова: stubborn, resourceful',
      true,
    ),
    reading(daysAgo(11), 'Charlotte’s Web', 6, 'Про Фёрн и поросёнка', ['runt', 'barn']),
    listening(
      daysAgo(13),
      'The Great Race',
      50,
      80,
      2,
      'The race was between a hare and a tortoise, the hare cheated.',
      ['cheat'],
    ),
  );
  const bobur = byName('Бобур Алиев');
  add(
    bobur,
    listening(
      daysAgo(13),
      'Marathon podcast',
      80,
      null,
      2,
      'It was about a guy who ran a marathon in the desert and almost gave up but finished.',
      [],
      'слушал подкаст про марафон, 80% с первого раза. It was about a guy who ran a marathon in the desert and almost gave up but finished.',
    ),
    listening(
      daysAgo(19),
      'Economics podcast',
      75,
      null,
      1,
      'The guest explained inflation and why prices go up.',
      ['inflation'],
    ),
    reading(daysAgo(24), 'Sapiens', 15, 'Аграрная революция', ['forager', 'surplus']),
  );
  const dilnoza = byName('Дильноза Ахмедова');
  add(
    dilnoza,
    listening(
      daysAgo(2),
      'BBC Learning English',
      70,
      null,
      2,
      'The episode was about working from home and its advantages and disadvantages.',
      ['commute', 'flexible'],
    ),
    listening(
      daysAgo(5),
      'BBC Learning English',
      70,
      null,
      2,
      'The episode was about working from home and its advantages and disadvantages.',
      ['remote'],
    ),
    listening(
      daysAgo(8),
      'BBC Learning English',
      65,
      null,
      2,
      'The episode was about working from home, advantages and disadvantages.',
      ['productivity'],
    ),
    reading(daysAgo(3), 'Atomic Habits', 14, 'Четыре закона привычек', ['cue', 'reward']),
  );
  const timur = byName('Тимур Рахимов');
  add(
    timur,
    listening(
      daysAgo(3),
      'Privacy podcast',
      85,
      null,
      2,
      'The podcast delineated the ramifications of ubiquitous surveillance, positing that privacy is an increasingly untenable notion.',
      [],
      'The podcast delineated the ramifications of ubiquitous surveillance, positing that privacy is an increasingly untenable notion. 85% с первого раза.',
    ),
    listening(
      daysAgo(6),
      'Privacy podcast',
      80,
      null,
      2,
      'It was about privacy and cameras in cities, the guest said we are watched everywhere.',
      ['surveillance'],
    ),
    reading(daysAgo(9), 'Animal Farm', 18, 'Свиньи взяли власть', ['rebellion', 'windmill']),
    reading(daysAgo(1), 'Animal Farm', 22, 'Строительство мельницы', ['toil', 'ration']),
  );
  const malika = byName('Малика Юсупова');
  add(
    malika,
    reading(daysAgo(0, 8), 'Pride and Prejudice', 30, 'Бал в Незерфилде', ['haughty', 'amiable']),
    reading(daysAgo(2), 'Pride and Prejudice', 28, 'Визит мистера Коллинза', [
      'entail',
      'parsonage',
    ]),
    reading(daysAgo(4), 'Pride and Prejudice', 26, 'Знакомство с Уикхемом', [
      'regiment',
      'militia',
    ]),
    listening(
      daysAgo(1),
      'The Daily',
      90,
      null,
      1,
      'The episode explained how the new tariffs affect small businesses.',
      ['tariff'],
    ),
    listening(
      daysAgo(5),
      'Stuff You Should Know',
      85,
      null,
      1,
      'How bridges are built and why some of them sing in the wind.',
      ['suspension'],
    ),
  );
}

interface F {
  id: string;
  kind: FlagKind;
  status: FlagStatus;
  student: S;
  reason: string;
  reportIndex: number | null;
  daysAgo: number;
  /** Further signals on the same report and what the card carries (one card per report). */
  more?: Array<{ kind: FlagKind; reason: string }>;
  details?: FlagDetails;
  /** Possible AI: the strength, the weekly-limit fold and the typing counters. */
  weight?: number;
  overLimit?: boolean;
  input?: InputView;
}
/** ТЗ v3 §2: the kinds in use; the rest are kept under "Switched-off kinds". */
const ACTIVE_KINDS: FlagKind[] = ['POSSIBLE_AI'];
const isActive = (f: F): boolean => ACTIVE_KINDS.includes(f.kind);

const AI_FRAGMENT =
  'In the first chapters, the author introduces Jonas, a boy who lives in a seemingly perfect community. However, the story gradually reveals that this perfection comes at a high price — people have lost the ability to choose.';
function marks(
  text: string,
  level: string[],
  style: string[],
): Array<{ start: number; end: number; kind: 'level' | 'style' }> {
  const out: Array<{ start: number; end: number; kind: 'level' | 'style' }> = [];
  for (const [list, kind] of [
    [level, 'level'],
    [style, 'style'],
  ] as const) {
    for (const w of list) {
      const i = text.indexOf(w);
      if (i >= 0) out.push({ start: i, end: i + w.length, kind });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

const FLAGS: F[] = [
  {
    id: uid(),
    kind: 'POSSIBLE_AI',
    status: 'NEW',
    student: byName('Акмаль Хадиев'),
    reportIndex: 0,
    daysAgo: 1,
    reason:
      'Текст почти без ошибок, хотя обычно ошибок заметно больше, пропали его типичные ошибки.',
    weight: 14.6,
    details: {
      possibleAi: {
        trigger: 'clean',
        groups: ['A'],
        weight: 14.6,
        basis: 'profile',
        profileReports: 5,
        errors: { now: 0, usual: 6.2, typicalGone: ['ARTICLE', 'PREPOSITION'] },
        aboveLevel: [],
        style: [],
        fragment: {
          text: 'The hosts explain why people forget their dreams. They say that the brain does not store them because it is busy with other work at night.',
          marks: [],
        },
        ask: [],
        errorQuotes: [],
      },
      metrics: { words: 118, errorsPer100: 0, advanced: 0 },
    },
  },
  {
    id: uid(),
    kind: 'POSSIBLE_AI',
    status: 'NEW',
    student: byName('Малика Юсупова'),
    reportIndex: 0,
    daysAgo: 2,
    reason:
      'Текст почти без ошибок, и так во всех его отчётах. Проверьте один раз в классе: если он пишет так сам, отметьте ложную тревогу, и проверка для него отключится.',
    weight: 10.6,
    details: {
      possibleAi: {
        trigger: 'clean-profile',
        groups: [],
        weight: 10.6,
        basis: 'profile',
        profileReports: 5,
        errors: { now: 0, usual: 0.6, typicalGone: [], level: 5.6 },
        aboveLevel: [],
        style: [],
        fragment: {
          text: 'The chapter shows how the family moves to a new town. The girl is nervous about her first day at school, but she meets a neighbour who helps her.',
          marks: [],
        },
        ask: [],
        errorQuotes: [],
      },
      metrics: { words: 124, errorsPer100: 0, advanced: 0 },
    },
  },
  {
    id: uid(),
    kind: 'POSSIBLE_AI',
    status: 'NEW',
    student: byName('Жасур Назаров'),
    reportIndex: 0,
    daysAgo: 1,
    reason:
      'Текст заметно чище, чем он пишет обычно: ошибок почти нет, много слов выше его уровня, исчезла разговорность.',
    weight: 34.2,
    input: {
      typingMs: 42_000,
      typedChars: 38,
      pastedChars: 0,
      pastes: 0,
      chunkChars: 640,
      maxChunk: 640,
      deletions: 2,
      sessions: 1,
      blocked: 0,
      insertedShare: 0.94,
      charsPerMinute: 54,
      tooFast: false,
    },
    details: {
      possibleAi: {
        groups: ['A', 'B', 'C'],
        weight: 34.2,
        basis: 'profile',
        profileReports: 5,
        errors: { now: 0.9, usual: 7.4, typicalGone: ['ARTICLE', 'TENSE'] },
        aboveLevel: ['seemingly', 'underscores', 'ultimately', 'pivotal', 'striking'],
        style: [
          { id: 'NO_COLLOQUIAL', evidence: [] },
          { id: 'LONG_SENTENCES', evidence: [] },
          { id: 'PUNCT', evidence: ['—'] },
        ],
        fragment: {
          text: AI_FRAGMENT,
          marks: marks(AI_FRAGMENT, ['seemingly', 'reveals'], ['However,', '—']),
        },
        ask: ['underscores', 'pivotal'],
        errorQuotes: ['a boy which lives'],
      },
      metrics: { words: 112, errorsPer100: 0.9, advanced: 5 },
    },
  },
  {
    id: uid(),
    kind: 'POSSIBLE_AI',
    status: 'NEW',
    student: byName('Севара Мирзаева'),
    reportIndex: 0,
    daysAgo: 2,
    reason:
      'Ошибок намного меньше обычного, пропали её типичные ошибки во временах, в тексте появились книжные связки.',
    weight: 22.6,
    details: {
      possibleAi: {
        groups: ['A', 'B'],
        weight: 22.6,
        basis: 'profile',
        profileReports: 4,
        errors: { now: 1.8, usual: 6.9, typicalGone: ['TENSE'] },
        aboveLevel: ['nevertheless'],
        style: [
          { id: 'BOOKISH', evidence: ['moreover', 'nevertheless'] },
          { id: 'TENSE', evidence: [] },
        ],
        fragment: {
          text: 'Moreover, the host explains that sleep protects memory. Nevertheless, most people ignore this advice.',
          marks: marks(
            'Moreover, the host explains that sleep protects memory. Nevertheless, most people ignore this advice.',
            [],
            ['Moreover,', 'Nevertheless,'],
          ),
        },
        ask: ['nevertheless'],
        errorQuotes: ['most people ignores', 'in the next day'],
      },
      metrics: { words: 96, errorsPer100: 1.8, advanced: 1 },
    },
  },
  {
    id: uid(),
    kind: 'POSSIBLE_AI',
    status: 'NEW',
    student: byName('Тимур Рахимов'),
    reportIndex: 0,
    daysAgo: 3,
    overLimit: true,
    reason: 'Ошибок меньше обычного и несколько новых слов выше его уровня.',
    weight: 21.1,
    details: {
      possibleAi: {
        trigger: 'groups',
        groups: ['A', 'C'],
        weight: 21.1,
        basis: 'profile',
        profileReports: 3,
        errors: { now: 2.4, usual: 5.6, typicalGone: [] },
        aboveLevel: ['reluctantly', 'timid', 'exterior'],
        style: [],
        fragment: {
          text: 'He reluctantly opened the door and looked at the timid boy outside.',
          marks: marks(
            'He reluctantly opened the door and looked at the timid boy outside.',
            ['reluctantly', 'timid'],
            [],
          ),
        },
        ask: ['reluctantly', 'timid'],
        errorQuotes: ['looked on the boy'],
      },
      metrics: { words: 84, errorsPer100: 2.4, advanced: 3 },
    },
  },
  {
    id: uid(),
    kind: 'PCT_JUMP',
    status: 'NEW',
    student: byName('Нилуфар Тошева'),
    reportIndex: 0,
    daysAgo: 3,
    reason:
      'Понимание с первого раза 100% после четырёх отчётов с 60–70%, без объяснений. Возможно, подкаст легче обычного или уже знакомый — стоит спросить.',
  },
  {
    id: uid(),
    kind: 'NORM_MISSED_WEEK',
    status: 'NEW',
    student: byName('Фирдавс Каримов'),
    reportIndex: null,
    daysAgo: 6,
    reason:
      'Неделя без единого отчёта (третья подряд). По правилу Рустама — повод для презентации. Бот только подсвечивает, санкций нет.',
  },
  {
    id: uid(),
    kind: 'TOO_POLISHED',
    status: 'NEW',
    student: byName('Жасур Назаров'),
    reportIndex: 0,
    daysAgo: 4,
    reason:
      'Почти без ошибок: 0.8 на 100 слов при обычных 6.4 для этого студента (порог для уровня 1.0). Выше уровня: «had been lingering», «a fleeting glimpse».',
    more: [
      {
        kind: 'GENERIC_RETELLING',
        reason:
          'Пересказ подошёл бы к любой главе: нет имён, событий и сцен, только общие слова о «приключениях и дружбе».',
      },
    ],
    details: {
      claims: {
        GENERIC_RETELLING: [
          {
            statement: 'Ни одного имени или события из главы.',
            quote: 'the chapter was about friendship and adventures',
          },
        ],
      },
      metrics: { words: 124, errorsPer100: 0.8, advanced: 2 },
      baseline: { reports: 3, errorsPer100: 6.4, advanced: 0 },
      errors: ['he dont like'],
      advancedQuotes: ['had been lingering', 'a fleeting glimpse'],
    },
  },
  {
    id: uid(),
    kind: 'FORWARDED',
    status: 'NEW',
    student: byName('Севара Мирзаева'),
    reportIndex: 0,
    daysAgo: 5,
    reason:
      'Отчёт переслан из другого чата. Часто это просто копия из заметок — но иногда чужой отчёт.',
  },
  {
    id: uid(),
    kind: 'SPOT_CHECK_FAILED',
    status: 'NEW',
    student: byName('Бобур Алиев'),
    reportIndex: 0,
    daysAgo: 13,
    reason:
      'Точечный вопрос по выпуску: ответ общий, без конкретики (VAGUE). Сам вопрос, ответ и фрагмент отчёта — в карточке.',
    details: {
      spotCheck: {
        question: 'Чем закончился выпуск про марафон?',
        answer: 'не помню, давно было, вроде хорошо',
        verdict: 'VAGUE',
        quote: null,
      },
    },
  },
  {
    id: uid(),
    kind: 'REPEATED_RETELLING',
    status: 'NEW',
    student: byName('Дильноза Ахмедова'),
    reportIndex: 0,
    daysAgo: 2,
    reason:
      'Пересказы трёх последних отчётов совпадают на 80%. Возможно, один и тот же выпуск или шаблон.',
  },
  {
    id: uid(),
    kind: 'STYLE_MISMATCH',
    status: 'NEW',
    student: byName('Тимур Рахимов'),
    reportIndex: 0,
    daysAgo: 3,
    reason:
      'В пересказе пять слов уровня C2, которых нет в словаре студента и не было в его текстах. Может быть, просто хорошо подготовился.',
  },
  {
    id: uid(),
    kind: 'FORWARDED',
    status: 'REVIEWED',
    student: byName('Фирдавс Каримов'),
    reportIndex: 0,
    daysAgo: 22,
    reason: 'Отчёт о чтении пришёл пересланным сообщением.',
  },
];

interface Setting {
  key: string;
  def: unknown;
}
const SETTINGS: Setting[] = [
  { key: 'norms.readingPerWeek', def: 3 },
  { key: 'norms.listeningPerWeek', def: 3 },
  { key: 'norms.cardsPerDay', def: 5 },
  { key: 'norms.startsOn', def: '2026-10-26' },
  { key: 'norms.minWordsPerReport', def: 0 },
  { key: 'norms.maxReportChars', def: 1500 },
  { key: 'words.maxPerReport', def: 30 },
  { key: 'cards.correctToAdvance', def: 1 },
  { key: 'cards.stage3ToLearned', def: 1 },
  { key: 'reminders.cardsTime', def: '09:00' },
  { key: 'reminders.reportsTime', def: '20:00' },
  { key: 'reminders.tiredDays', def: 5 },
  { key: 'health.yellowInactiveDays', def: 4 },
  { key: 'health.redInactiveDays', def: 8 },
  { key: 'ai.spotCheckProbability', def: 0.2 },
  { key: 'input.blockPaste', def: false },
  { key: 'ai.possibleAi.weeklyLimit', def: 8 },
  { key: 'ai.possibleAi.errors.minDrop', def: 3 },
  { key: 'ai.possibleAi.aboveLevelWords', def: 3 },
  { key: 'ai.possibleAi.style.minMarkers', def: 2 },
  { key: 'ai.possibleAi.clean.maxErrors', def: 1 },
  { key: 'ai.dailyTokenLimitPerStudent', def: 40_000 },
];

export class MockAdminApi implements AdminApi {
  readonly features = { teacherChat: true, parentReport: true };
  private names = new Map<string, string>();
  private archived = new Set<string>();
  /** Demo: words without a lexicon entry; the catch-up «fetches» them. */
  private lexiconGaps = 16;
  /** Demo: reports not measured for the Possible AI profile; the backfill «measures» them. */
  private unmeasured = 412;
  private flagStatus = new Map<string, FlagStatus>(FLAGS.map((f) => [f.id, f.status]));
  private levels = new Map<number, GroupLevel>(GROUPS.map((x) => [x.chatId, x.level]));
  /** D12: the owner's names for groups. */
  private groupNames = new Map<number, string>();
  /** W5: words the teacher removed in this demo run. */
  private removedWords = new Set<string>();
  /** Teacher's corrections of words in this demo run. */
  private wordEdits = new Map<string, Partial<Word>>();
  private inactive = new Set<number>();
  private overrides = new Map<string, { value: unknown; updatedAt: string }>();
  private staffRows: StaffMember[] = STAFF.map((s) => ({ ...s }));
  private lists: WordListView[] = [];
  private listWords = new Map<
    string,
    Array<{ id: string; word: string; translation: string | null }>
  >();
  private checkRunning = false;
  private checks: MembershipCheck[] = [
    {
      id: uid(),
      startedAt: '2026-09-01T05:00:00.000Z',
      finishedAt: '2026-09-01T05:02:10.000Z',
      checked: 96,
      archived: 3,
      restored: 1,
      levelChanged: 2,
      failedGroups: [-1005],
    },
    {
      id: uid(),
      startedAt: '2026-08-01T05:00:00.000Z',
      finishedAt: '2026-08-01T05:01:50.000Z',
      checked: 98,
      archived: 2,
      restored: 0,
      levelChanged: 0,
      failedGroups: [],
    },
    {
      id: uid(),
      startedAt: '2026-07-01T05:00:00.000Z',
      finishedAt: '2026-07-01T05:02:30.000Z',
      checked: 94,
      archived: 5,
      restored: 2,
      levelChanged: 4,
      failedGroups: [],
    },
  ];

  constructor(private readonly role: 'OWNER' | 'TEACHER' = 'OWNER') {
    this.createList(
      'Unit 5 — Travel',
      'GROUP',
      g('Upper 16:00').chatId,
      null,
      'itinerary — маршрут\nlayover — пересадка\nboarding pass — посадочный талон\ncustoms — таможня\naisle seat\nturbulence\nresilient — стойкий\nthorough — тщательный\nlook forward to\npostpone — откладывать\ndestination\nsouvenir\nbackpack\nexcursion\nfare\nreservation\ncurrency\nvoyage\nlandmark\nsightseeing',
      {
        studentsAddressed: 17,
        studentsAdded: 11,
        wordsAdded: 96,
        wordsLearned: 3,
        studentsHidden: 2,
      },
    );
    this.createList(
      'Phrasal verbs — базовые',
      'ALL',
      null,
      null,
      'give up — сдаваться\nlook after\nput off\nrun out of\ncarry on\nfind out\nturn down\nset up\nbring up\ncome across\nget along\nlook into\nmake up\npick up\npoint out\nput up with\nshow off\ntake off\nwork out\ncall off\nbreak down\ncheck in\ncome up with\ndrop by\nfigure out\nhang out\nhold on\nkeep up\nlet down\nmove on\npass away\nrun into\nsettle down\nstand for\ntake after',
      {
        studentsAddressed: 96,
        studentsAdded: 60,
        wordsAdded: 540,
        wordsLearned: 14,
        studentsHidden: 5,
      },
    );
    const closed = this.createList(
      'IELTS Writing — linking words',
      'LEVEL',
      null,
      'IELTS',
      'moreover\nfurthermore\nnevertheless\nnonetheless\nconsequently\ntherefore\nwhereas\nalbeit\nnotwithstanding\nhence\nthus\nin contrast\non the contrary\nin addition\nlikewise\nsimilarly\nconversely\nultimately\nadmittedly\narguably\nsubsequently\nmeanwhile\nin summary\nto conclude',
      {
        studentsAddressed: 29,
        studentsAdded: 22,
        wordsAdded: 310,
        wordsLearned: 9,
        studentsHidden: 0,
      },
    );
    closed.status = 'CLOSED';
  }

  private get thresholds(): { warn: number; bad: number } {
    return {
      warn: Number(this.setting('health.yellowInactiveDays')),
      bad: Number(this.setting('health.redInactiveDays')),
    };
  }
  private setting(key: string): unknown {
    return this.overrides.get(key)?.value ?? SETTINGS.find((s) => s.key === key)?.def;
  }
  private get norms(): { reading: number; listening: number } {
    return {
      reading: Number(this.setting('norms.readingPerWeek')),
      listening: Number(this.setting('norms.listeningPerWeek')),
    };
  }
  private assertOwner(): void {
    if (this.role !== 'OWNER')
      throw new ApiError('201953', 'Это действие доступно только владельцу школы.', 403);
  }
  private nameOf(s: S): string {
    return this.names.get(s.id) ?? s.name;
  }
  private ref(s: S): StudentRow['groups'] {
    return [{ chatId: s.group.chatId, title: s.group.title }];
  }
  private healthOf(s: S): Health {
    return healthOf(s, this.thresholds, this.archived.has(s.id));
  }
  private row(s: S): StudentRow {
    const norms = this.norms;
    return {
      id: s.id,
      name: this.nameOf(s),
      firstName: s.name.split(' ')[0],
      lastName: s.name.split(' ')[1] ?? null,
      displayName: this.names.get(s.id) ?? null,
      username: s.username,
      status: this.archived.has(s.id) ? 'ARCHIVED' : 'ACTIVE',
      level: this.levels.get(s.group.chatId) ?? s.group.level,
      groups: this.ref(s),
      health: this.healthOf(s),
      silentDays: s.silent,
      dmBlocked: !!s.blocked,
      lastActivityAt: daysAgo(s.silent).toISOString(),
      registeredAt: '2026-02-03T10:00:00.000Z',
      week: {
        reading: s.r,
        listening: s.l,
        readingNorm: norms.reading,
        listeningNorm: norms.listening,
      },
      words: { total: s.words, learned: s.learned },
      newFlags: FLAGS.filter(
        (f) => isActive(f) && f.student === s && this.flagStatus.get(f.id) === 'NEW',
      ).length,
    };
  }
  private detail(s: S): StudentDetail {
    const r = this.row(s);
    return {
      ...r,
      telegramUserId: 100_000 + Number(s.id.slice(-2)),
      manualAccess: false,
      archiveReason: this.archived.has(s.id) ? 'MANUAL' : null,
      archivedAt: this.archived.has(s.id) ? new Date().toISOString() : null,
      calmUntil: null,
    };
  }
  private flagView(f: F, withStudent = true): FlagView {
    const report = f.reportIndex === null ? null : (REPORTS[f.student.id]?.[f.reportIndex] ?? null);
    const status = this.flagStatus.get(f.id) ?? f.status;
    const kinds: FlagKind[] = [f.kind, ...(f.more ?? []).map((m) => m.kind)];
    const reasons: Partial<Record<FlagKind, string>> = { [f.kind]: f.reason };
    for (const m of f.more ?? []) reasons[m.kind] = m.reason;
    return {
      id: f.id,
      kind: f.kind,
      kinds,
      reasons,
      details: { ...(f.details ?? {}), reasons },
      status,
      weight: f.weight ?? null,
      overLimit: Boolean(f.overLimit) && status === 'NEW',
      input: f.input ?? null,
      classSample:
        f.kind === 'POSSIBLE_AI'
          ? ((this.classSamples.get(f.student.id) ?? []).find((s) => s.measured) ?? null)
          : null,
      reason: [f.reason, ...(f.more ?? []).map((m) => m.reason)].join('\n'),
      createdAt: daysAgo(f.daysAgo, 21).toISOString(),
      reviewedAt: status === 'NEW' ? null : new Date().toISOString(),
      student: withStudent ? this.row(f.student) : null,
      report,
    };
  }
  private card(s: S): StudentCard {
    const norms = this.norms;
    const weeks = weeksBack(6);
    const calendar: Week[] = weeks.map((weekStart, i) => ({
      weekStart,
      reading: { done: s.history[i]?.[0] ?? 0, norm: norms.reading },
      listening: { done: s.history[i]?.[1] ?? 0, norm: norms.listening },
    }));
    const reports = (REPORTS[s.id] ?? [])
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      student: this.detail(s),
      calendar,
      words: {
        total: s.words,
        learning: s.words - s.learned,
        learned: s.learned,
        priority: Math.round(s.words / 5),
        byCefr: {},
        bySource: {},
      },
      flags: FLAGS.filter((f) => isActive(f) && f.student === s).map((f) =>
        this.flagView(f, false),
      ),
      recentReports: reports.slice(0, 10).map((r): Report => stripRaw(r)),
      canEdit: this.role === 'OWNER',
    };
  }
  private find(id: string): S {
    const s = STUDENTS.find((x) => x.id === id);
    if (!s) throw new ApiError('203002', 'Студент не найден.', 404);
    return s;
  }
  private createList(
    title: string,
    scope: 'GROUP' | 'LEVEL' | 'ALL',
    groupChatId: number | null,
    level: GroupLevel | null,
    text: string,
    coverage?: Omit<WordListView['coverage'] & object, 'words'>,
  ): WordListView {
    const items = text
      .split(/[\n,;]+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [word, translation] = l.split(/\s+[—–-]\s+/);
        return { id: uid(), word: word.trim(), translation: translation?.trim() ?? null };
      });
    const grp =
      groupChatId === null ? null : (GROUPS.find((x) => x.chatId === groupChatId) ?? null);
    const addressed =
      scope === 'ALL'
        ? 96
        : scope === 'LEVEL'
          ? GROUPS.filter((x) => x.level === level).reduce((n, x) => n + x.members, 0)
          : (grp?.members ?? 0);
    const list: WordListView = {
      id: uid(),
      title,
      scope,
      group: grp ? { chatId: grp.chatId, title: grp.title } : null,
      level,
      status: 'ACTIVE',
      createdBy: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      coverage: {
        words: items.length,
        studentsAddressed: addressed,
        studentsAdded: 0,
        wordsAdded: 0,
        wordsLearned: 0,
        studentsHidden: 0,
        ...(coverage ?? {}),
      },
    };
    this.lists.unshift(list);
    this.listWords.set(list.id, items);
    return list;
  }
  private withItems(l: WordListView): WordListView {
    return { ...l, items: this.listWords.get(l.id) ?? [] };
  }

  auth: AdminApi['auth'] = {
    requestCode: async () => ({ expiresAt: new Date(Date.now() + 300_000).toISOString() }),
    verifyCode: async () => ({ token: 'demo', roles: [this.role], name: null }),
  };

  overview: AdminApi['overview'] = async (week) => {
    await delay();
    const active = STUDENTS.filter((s) => !this.archived.has(s.id));
    const weeks = weeksBack(10);
    const offset = week === 'last' ? 1 : 0;
    const readingPct = [0.61, 0.57, 0.64, 0.7, 0.66, 0.6, 0.63, 0.58, 0.55, 0.57];
    const listeningPct = [0.48, 0.51, 0.49, 0.52, 0.5, 0.47, 0.44, 0.4, 0.42, 0.41];
    const totals = { good: 0, warn: 0, bad: 0 };
    for (const gr of GROUPS) {
      totals.good += gr.good;
      totals.warn += gr.warn;
      totals.bad += gr.bad;
    }
    const norms = this.norms;
    // D3: by the norm first (met → filled → reports → pages); a REVIEWED flag this week excludes.
    const confirmed = new Set(
      FLAGS.filter((f) =>
        ['CONFIRMED', 'REVIEWED'].includes(this.flagStatus.get(f.id) ?? f.status),
      ).map((f) => f.student.id),
    );
    const weekReports = (s: S): AdminReport[] =>
      (REPORTS[s.id] ?? []).filter((r) => r.weekStart === weeks[offset]);
    const top = active
      .filter((s) => !confirmed.has(s.id))
      .map((s) => {
        const rs = weekReports(s);
        const reading = offset === 0 ? s.r : (s.history[1]?.[0] ?? 0);
        const listening = offset === 0 ? s.l : (s.history[1]?.[1] ?? 0);
        const normMet = reading >= norms.reading && listening >= norms.listening;
        return {
          s,
          normMet,
          week: { reading, listening, readingNorm: norms.reading, listeningNorm: norms.listening },
          pages: rs.reduce((n, r) => n + (r.pages ?? 0), 0),
          reports: rs.length,
          score: [
            Number(normMet),
            Math.min(reading, norms.reading) + Math.min(listening, norms.listening),
            rs.length,
          ],
        };
      })
      .filter((x) => x.reports > 0)
      .sort((a, b) => {
        for (let i = 0; i < a.score.length; i += 1)
          if (a.score[i] !== b.score[i]) return b.score[i] - a.score[i];
        return b.pages - a.pages || a.s.name.localeCompare(b.s.name);
      })
      .slice(0, 3);
    const countWeek = (w: string): { total: number; reading: number; listening: number } => {
      let reading = 0;
      let listening = 0;
      for (const s of active)
        for (const r of REPORTS[s.id] ?? [])
          if (r.weekStart === w) {
            if (r.type === 'READING') reading += 1;
            else listening += 1;
          }
      // the demo's hand-written reports cover a few students; scale to the school
      const k = 6;
      return { total: (reading + listening) * k, reading: reading * k, listening: listening * k };
    };
    const latestReports: NonNullable<Overview['latestReports']> = active
      .flatMap((s) => (REPORTS[s.id] ?? []).map((r) => ({ s, r })))
      .sort((a, b) => b.r.createdAt.localeCompare(a.r.createdAt))
      .slice(0, 20)
      .map(({ s, r }) => ({
        ...stripRaw(r),
        student: { ...this.row(s), health: this.healthOf(s) },
        week: {
          reading: s.r,
          listening: s.l,
          readingNorm: norms.reading,
          listeningNorm: norms.listening,
        },
      }));
    const stats: Overview['stats'] = {
      activeStudents: 96 - this.archived.size,
      pendingStudents: 0,
      archivedStudents: 4 + this.archived.size,
      groups: GROUPS.length,
      readingRate: readingPct[offset],
      readingRateDelta: Math.round((readingPct[offset] - readingPct[offset + 1]) * 100) / 100,
      listeningRate: listeningPct[offset],
      listeningRateDelta: Math.round((listeningPct[offset] - listeningPct[offset + 1]) * 100) / 100,
      cardsThisWeek: offset === 0 ? 1240 : 1315,
      newFlags: FLAGS.filter(
        (f) => isActive(f) && !f.overLimit && this.flagStatus.get(f.id) === 'NEW',
      ).length,
      flagsRaisedThisWeek: FLAGS.filter((f) => isActive(f) && f.daysAgo <= 6).length,
      reportsThisWeek: countWeek(weeks[offset]),
      reportsLastWeek: countWeek(weeks[offset + 1]),
      aiMonth: this.role === 'OWNER' ? { costUsd: 4.37, tokens: 1_860_000, calls: 912 } : null,
    };
    return {
      weekStart: weeks[offset],
      generatedAt: new Date().toISOString(),
      windows: { closed: offset === 0 ? 2 : 3, total: 3 },
      stats,
      healthByGroup: GROUPS.map((gr) => ({
        chatId: gr.chatId,
        title: gr.title,
        level: this.levels.get(gr.chatId) ?? gr.level,
        good: gr.good,
        warn: gr.warn,
        bad: gr.bad,
        members: gr.members,
        pending: 0,
      })),
      healthTotals: totals,
      history: weeks
        .slice(offset, offset + 8)
        .map((weekStart, i) => ({
          weekStart,
          reading: readingPct[offset + i],
          listening: listeningPct[offset + i],
          students: 96,
        }))
        .reverse(),
      topReaders: top.map(({ s, pages, reports, normMet, week: w }) => ({
        ...this.row(s),
        pages,
        reports,
        normMet,
        week: w,
      })),
      latestReports,
      attention: active
        .map((s) => ({
          s,
          health: this.healthOf(s),
          noReports: s.history.slice(0, 3).every(([r, l]) => r === 0 && l === 0),
        }))
        .filter((x) => x.noReports || x.health !== 'good')
        .sort(
          (a, b) =>
            Number(b.noReports) - Number(a.noReports) ||
            { bad: 0, warn: 1, good: 2 }[a.health] - { bad: 0, warn: 1, good: 2 }[b.health] ||
            b.s.silent - a.s.silent,
        )
        .map(({ s, health, noReports }) => ({
          ...this.row(s),
          health,
          noReportsForWeeks: noReports ? 3 : 0,
          week: {
            reading: s.r,
            listening: s.l,
            readingNorm: norms.reading,
            listeningNorm: norms.listening,
          },
        })),
    };
  };

  reports: AdminApi['reports'] = {
    one: async (id) => {
      await delay();
      for (const s of STUDENTS) {
        const r = (REPORTS[s.id] ?? []).find((x) => x.id === id);
        if (!r) continue;
        const full: ReportFull = {
          ...r,
          rawText: r.rawText ?? r.summary ?? '',
          isForwarded: r.isForwarded ?? false,
          slot: Math.min(
            3,
            Math.max(1, Math.ceil((((new Date(r.createdAt).getDay() + 6) % 7) + 1) / 2.5)),
          ),
          parsed: {
            type: r.type,
            sourceTitle: r.sourceTitle,
            pages: r.pages,
            firstPassPct: r.firstPassPct,
            secondPassPct: r.secondPassPct,
            listenCount: r.listenCount,
            summary: r.summary,
          },
          aiMetrics: r.rawText
            ? { words: r.rawText.split(/\s+/).length, errorsPer100: 3.1, advanced: 0 }
            : null,
          words: wordsOf(r),
          flags: FLAGS.filter(
            (f) => f.reportIndex !== null && REPORTS[f.student.id]?.[f.reportIndex]?.id === id,
          ).map((f) => ({
            id: f.id,
            status: this.flagStatus.get(f.id) ?? f.status,
            kinds: [f.kind, ...(f.more ?? []).map((m) => m.kind)],
          })),
        };
        return full;
      }
      throw new ApiError('305002', 'Отчёт не найден.', 404);
    },
  };

  students: AdminApi['students'] = {
    list: async (q) => {
      await delay();
      const rank = { bad: 0, warn: 1, good: 2 };
      const needle = q.q?.trim().toLowerCase();
      return STUDENTS.map((s) => this.row(s))
        .filter((r) => (q.status ? r.status === q.status : r.status !== 'ARCHIVED'))
        .filter((r) => !q.health || r.health === q.health)
        .filter(
          (r) => q.groupChatId === undefined || r.groups.some((x) => x.chatId === q.groupChatId),
        )
        .filter(
          (r) =>
            !needle ||
            r.name.toLowerCase().includes(needle) ||
            (r.username ?? '').toLowerCase().includes(needle),
        )
        .sort((a, b) => rank[a.health] - rank[b.health] || b.silentDays - a.silentDays);
    },
    one: async (id) => {
      await delay();
      return this.card(this.find(id));
    },
    reports: async (id, limit) => {
      await delay();
      const all = (REPORTS[id] ?? [])
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { data: all.slice(0, limit), meta: { nextCursor: null } };
    },
    words: async (id) => {
      await delay();
      this.find(id);
      return (REPORTS[id] ?? [])
        .flatMap((r) => wordsOf(r))
        .filter((w) => !this.removedWords.has(w.id))
        .map((w) => ({ ...w, ...this.wordEdits.get(w.id) }));
    },
    editWord: async (id, wordId, patch) => {
      await delay();
      this.find(id);
      const w = (REPORTS[id] ?? []).flatMap((r) => wordsOf(r)).find((x) => x.id === wordId);
      if (!w) throw new ApiError('304002', 'Слово не найдено.', 404);
      const next = { ...(this.wordEdits.get(wordId) ?? {}) };
      if (patch.word !== undefined) next.word = patch.word.trim();
      if (patch.translation !== undefined) next.translation = patch.translation.trim() || null;
      this.wordEdits.set(wordId, next);
      return { ...w, ...next };
    },
    removeWord: async (id, wordId) => {
      await delay();
      this.find(id);
      const w = (REPORTS[id] ?? []).flatMap((r) => wordsOf(r)).find((x) => x.id === wordId);
      if (!w) throw new ApiError('304002', 'Слово не найдено.', 404);
      this.removedWords.add(wordId);
      return { ...w, status: 'REMOVED' };
    },
    exportWords: async (id, format) => {
      await delay();
      const s = this.find(id);
      const rows = (REPORTS[id] ?? [])
        .flatMap((r) => wordsOf(r))
        .filter((w) => !this.removedWords.has(w.id));
      const esc = (v: string | null): string => `"${(v ?? '').replace(/"/g, '""')}"`;
      const content =
        format === 'txt'
          ? rows.map((w) => (w.translation ? `${w.word} — ${w.translation}` : w.word)).join('\n')
          : [
              'word;translation;example;cefr;status;stage;source;added',
              ...rows.map((w) =>
                [
                  esc(w.word),
                  esc(w.translation),
                  esc(w.example),
                  esc(w.cefr),
                  esc(w.status),
                  String(w.stage),
                  esc(w.source),
                  w.createdAt.slice(0, 10),
                ].join(';'),
              ),
            ].join('\n');
      return {
        filename: `thinkread-words-${s.name.replace(/\s+/g, '_')}-${isoDay(new Date())}.${format}`,
        content: `${content}\n`,
      };
    },
    rename: async (id, displayName) => {
      this.assertOwner();
      const s = this.find(id);
      if (displayName) this.names.set(id, displayName);
      else this.names.delete(id);
      return this.card(s);
    },
    archive: async (id) => {
      this.assertOwner();
      this.archived.add(id);
      return this.card(this.find(id));
    },
    restore: async (id) => {
      this.assertOwner();
      this.archived.delete(id);
      return this.card(this.find(id));
    },
    recheck: async (id) => {
      await delay(600);
      return { action: 'NONE', levelChanged: false, failedGroups: [], ...this.card(this.find(id)) };
    },
  };

  flags: AdminApi['flags'] = {
    list: async (q) => {
      await delay();
      const want = q.kinds ?? (q.kind ? 'all' : 'active');
      return FLAGS.filter((f) => want === 'all' || isActive(f) === (want === 'active'))
        .map((f) => this.flagView(f))
        .filter((f) => !q.status || f.status === q.status)
        .filter((f) => !q.kind || f.kind === q.kind)
        .filter((f) => !q.studentId || f.student?.id === q.studentId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    one: async (id) => {
      await delay();
      const f = FLAGS.find((x) => x.id === id);
      if (!f) throw new ApiError('213002', 'Флаг не найден.', 404);
      const view = this.flagView(f);
      const previous = view.report
        ? (REPORTS[f.student.id] ?? [])
            .filter((r) => r.type === view.report?.type && r.id !== view.report?.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 3)
        : (REPORTS[f.student.id] ?? [])
            .slice()
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 2);
      const detail: FlagDetail = { ...view, previousReports: previous };
      return detail;
    },
    review: async (id, status) => {
      const f = FLAGS.find((x) => x.id === id);
      if (!f) throw new ApiError('213002', 'Флаг не найден.', 404);
      this.flagStatus.set(id, status);
      return this.flagView(f);
    },
  };

  /** ТЗ v3 §4: presentation marks of the demo school (student id → marks). */
  private presentations = new Map<string, PresentationMarks>([
    [
      byName('Бобур Алиев').id,
      { assigned: null, lastDone: { id: uid(), doneOn: isoDay(daysAgo(20)) }, doneCount: 1 },
    ],
    [
      byName('Фирдавс Каримов').id,
      { assigned: { id: uid(), assignedOn: isoDay(daysAgo(2)) }, lastDone: null, doneCount: 0 },
    ],
  ]);

  /** §3.7: the demo school has one class sample, for the student with the strongest card. */
  private classSamples = new Map<string, ClassSample[]>([
    [
      byName('Жасур Назаров').id,
      [
        {
          id: uid(),
          studentId: byName('Жасур Назаров').id,
          writtenOn: daysAgo(12, 10).toISOString().slice(0, 10),
          note: 'пересказ в классе, 15 минут',
          text: 'The episode was about a man who want to change his life. He go to another city and there he find a new job. I think he was right because he was not happy before. In the end he meet his old friend and they talks about the past.',
          addedAt: daysAgo(12, 10).toISOString(),
          measured: true,
          words: 49,
          errorsPer100: 10.2,
          typical: ['AGREEMENT', 'TENSE', 'ARTICLE'],
          expired: false,
        },
      ],
    ],
  ]);

  samples: AdminApi['samples'] = {
    list: async (studentId) => {
      await delay();
      return [...(this.classSamples.get(studentId) ?? [])];
    },
    add: async (studentId, body) => {
      await delay();
      const words = body.text.trim().split(/\s+/).length;
      const sample: ClassSample = {
        id: uid(),
        studentId,
        writtenOn: body.writtenOn ?? new Date().toLocaleDateString('en-CA'),
        note: body.note ?? null,
        text: body.text,
        addedAt: new Date().toISOString(),
        measured: words >= 40,
        words: words >= 40 ? words : null,
        // The demo does not read the text: a plausible number for a class retelling.
        errorsPer100: words >= 40 ? 8.3 : null,
        typical: words >= 40 ? ['ARTICLE', 'TENSE'] : [],
        expired: false,
      };
      const list = [sample, ...(this.classSamples.get(studentId) ?? [])];
      this.classSamples.set(
        studentId,
        list.sort((a, b) => b.writtenOn.localeCompare(a.writtenOn)),
      );
      return sample;
    },
    transcribe: async () => {
      await delay(900);
      return {
        text: 'Yesterday we was read a story about a boy who live near the forest. Every day he go there with his dog and one day they find a old house. Nobody lives in it, but the door is open and they decides to look [?]. It was very dark there and they was afraid.',
        unreadable: 1,
      };
    },
    measure: async (id) => {
      await delay();
      for (const list of this.classSamples.values()) {
        const found = list.find((s) => s.id === id);
        if (found) return found;
      }
      throw new ApiError('313002', 'Sample not found', 404);
    },
    remove: async (id) => {
      await delay();
      for (const [studentId, list] of this.classSamples)
        this.classSamples.set(
          studentId,
          list.filter((s) => s.id !== id),
        );
      return { removed: true };
    },
    needed: async () => {
      await delay();
      const active = STUDENTS.filter((s) => !this.archived.has(s.id));
      const has = (s: S): boolean =>
        (this.classSamples.get(s.id) ?? []).some((x) => x.measured && !x.expired);
      const needOf = (s: S): SampleNeed | null => {
        if (has(s)) return null;
        const cards = FLAGS.filter((f) => f.kind === 'POSSIBLE_AI' && f.student.id === s.id);
        if (cards.some((f) => (this.flagStatus.get(f.id) ?? f.status) === 'CONFIRMED'))
          return 'CONFIRMED';
        if (cards.some((f) => f.details?.possibleAi?.trigger === 'clean-profile'))
          return 'ALWAYS_CLEAN';
        return (REPORTS[s.id] ?? []).length < 3 ? 'FEW_REPORTS' : null;
      };
      const order: SampleNeed[] = ['CONFIRMED', 'ALWAYS_CLEAN', 'EXPIRED', 'FEW_REPORTS'];
      const rows = active
        .map((s) => ({ s, need: needOf(s) }))
        .filter((r): r is { s: S; need: SampleNeed } => r.need !== null)
        .sort((a, b) => order.indexOf(a.need) - order.indexOf(b.need))
        .map((r) => ({ student: this.row(r.s), need: r.need, sample: null }));
      return { students: active.length, rows };
    },
  };

  noReport: AdminApi['noReport'] = {
    table: async (week) => {
      await delay();
      const offset = week === 'last' ? 1 : 0;
      const norms = this.norms;
      const closed = offset === 0 ? 2 : 3;
      const due = (norm: number): number => Math.max(0, norm - (3 - closed));
      const active = STUDENTS.filter((s) => !this.archived.has(s.id));
      const rows = active
        .map((s) => ({ s, cell: s.history[offset] ?? [0, 0] }))
        .filter(({ cell }) => cell[0] < due(norms.reading) || cell[1] < due(norms.listening))
        .map(({ s, cell }) => ({
          student: this.row(s),
          reading: cell[0],
          listening: cell[1],
          presentation: this.presentations.get(s.id) ?? {
            assigned: null,
            lastDone: null,
            doneCount: 0,
          },
        }))
        .sort(
          (a, b) =>
            (a.student.groups[0]?.title ?? '').localeCompare(b.student.groups[0]?.title ?? '') ||
            (a.presentation.lastDone?.doneOn ?? '').localeCompare(
              b.presentation.lastDone?.doneOn ?? '',
            ),
        );
      const table: NoReportTable = {
        weekStart: weeksBack(2)[offset],
        final: offset === 1,
        windows: { closed, total: 3 },
        norm: { reading: norms.reading, listening: norms.listening },
        students: active.length,
        today: isoDay(new Date()),
        rows,
      };
      return table;
    },
    mark: async (studentId, action, date) => {
      await delay();
      const on = date ?? isoDay(new Date());
      const cur = this.presentations.get(studentId) ?? {
        assigned: null,
        lastDone: null,
        doneCount: 0,
      };
      const next: PresentationMarks =
        action === 'assign'
          ? { ...cur, assigned: { id: cur.assigned?.id ?? uid(), assignedOn: on } }
          : {
              assigned: null,
              lastDone: { id: cur.assigned?.id ?? uid(), doneOn: on },
              doneCount: cur.doneCount + 1,
            };
      this.presentations.set(studentId, next);
      return next;
    },
    unmark: async (id) => {
      await delay();
      for (const [studentId, p] of this.presentations) {
        if (p.assigned?.id === id) this.presentations.set(studentId, { ...p, assigned: null });
        else if (p.lastDone?.id === id)
          this.presentations.set(studentId, {
            ...p,
            lastDone: null,
            doneCount: Math.max(0, p.doneCount - 1),
          });
      }
      return { id, removed: true };
    },
  };

  private groupView(gr: G): GroupView {
    const staffName = new Map(this.staffRows.map((s) => [s.telegramUserId, s.name]));
    const pct = {
      '-1001': [0.47, 0.35],
      '-1002': [0.52, 0.4],
      '-1003': [0.68, 0.55],
      '-1004': [0.73, 0.6],
      '-1005': [0.6, 0.52],
      '-1006': [0.57, 0.45],
    }[String(gr.chatId)] ?? [0.5, 0.4];
    const own = this.groupNames.get(gr.chatId);
    return {
      chatId: gr.chatId,
      title: own || gr.title,
      telegramTitle: own ? gr.title : null,
      level: this.levels.get(gr.chatId) ?? gr.level,
      isActive: !this.inactive.has(gr.chatId),
      members: gr.members,
      teachers: gr.teachers.map((id) => ({ telegramUserId: id, name: staffName.get(id) ?? null })),
      teachersRefreshedAt: daysAgo(1).toISOString(),
      week: {
        reading: pct[0],
        listening: pct[1],
        students: gr.members,
        windowsClosed: 2,
        windows: 3,
      },
      createdAt: '2026-01-15T08:00:00.000Z',
    };
  }

  groups: AdminApi['groups'] = {
    list: async () => {
      await delay();
      return GROUPS.filter((gr) => !this.inactive.has(gr.chatId)).map((gr) => this.groupView(gr));
    },
    one: async (chatId) => {
      await delay();
      const gr = GROUPS.find((x) => x.chatId === chatId);
      if (!gr || this.inactive.has(chatId)) throw new ApiError('202002', 'Группа не найдена.', 404);
      const norms = this.norms;
      const mine = STUDENTS.filter((s) => s.group.chatId === chatId && !this.archived.has(s.id));
      const rank = { bad: 0, warn: 1, good: 2 };
      const members = mine
        .map((s) => this.row(s))
        .sort((a, b) => rank[a.health] - rank[b.health] || b.silentDays - a.silentDays);
      const rate = (pick: 0 | 1, weekIdx: number): number =>
        mine.length
          ? Math.round(
              (mine.filter(
                (s) =>
                  (weekIdx === 0 ? (pick === 0 ? s.r : s.l) : (s.history[weekIdx]?.[pick] ?? 0)) >=
                  (pick === 0 ? norms.reading : norms.listening),
              ).length /
                mine.length) *
                100,
            ) / 100
          : 0;
      const view = this.groupView(gr);
      const detail: GroupDetail = {
        group: { ...view, members: mine.length },
        stats: {
          weekStart: weeksBack(1)[0],
          members: mine.length,
          pending: 0,
          archived: STUDENTS.filter((s) => s.group.chatId === chatId && this.archived.has(s.id))
            .length,
          week: { reading: rate(0, 0), listening: rate(1, 0) },
          lastWeek: { reading: rate(0, 1), listening: rate(1, 1) },
          reportsThisWeek: mine.reduce(
            (n, s) =>
              n + (REPORTS[s.id] ?? []).filter((r) => r.weekStart === weeksBack(1)[0]).length,
            0,
          ),
          newFlags: members.reduce((n, m) => n + m.newFlags, 0),
          health: {
            good: members.filter((m) => m.health === 'good').length,
            warn: members.filter((m) => m.health === 'warn').length,
            bad: members.filter((m) => m.health === 'bad').length,
          },
        },
        members,
        pending: [],
      };
      return detail;
    },
    rename: async (chatId, title) => {
      this.assertOwner();
      const gr = GROUPS.find((x) => x.chatId === chatId);
      if (!gr) throw new ApiError('202002', 'Группа не найдена.', 404);
      if (title.trim()) this.groupNames.set(chatId, title.trim());
      else this.groupNames.delete(chatId);
      return this.groupView(gr);
    },
    ask: async (chatId, question) => {
      await delay(900);
      const gr = GROUPS.find((x) => x.chatId === chatId);
      if (!gr) throw new ApiError('202002', 'Группа не найдена.', 404);
      const mine = STUDENTS.filter((s) => s.group.chatId === chatId && !this.archived.has(s.id));
      const behind = mine.filter((s) => s.r < this.norms.reading || s.l < this.norms.listening);
      const title = this.groupNames.get(chatId) || gr.title;
      const q = question.toLowerCase();
      if (/отста|lag|behind|кто/.test(q))
        return {
          text: behind.length
            ? `В группе ${title} отстают ${behind.length} из ${mine.length}: ${behind
                .map(
                  (s) =>
                    `${this.nameOf(s)} (чтение ${s.r}/3, аудио ${s.l}/3, тишина ${s.silent} дн.)`,
                )
                .join('; ')}. Начать стоит с тех, у кого тишина дольше всего.`
            : `В группе ${title} на этой неделе все идут по норме.`,
        };
      return {
        text: `${title}: ${mine.length} студентов, норму по чтению выполняют ${Math.round(
          (mine.filter((s) => s.r >= this.norms.reading).length / Math.max(mine.length, 1)) * 100,
        )}%, по аудированию ${Math.round(
          (mine.filter((s) => s.l >= this.norms.listening).length / Math.max(mine.length, 1)) * 100,
        )}%. Новых флагов: ${FLAGS.filter((f) => f.student.group.chatId === chatId && this.flagStatus.get(f.id) === 'NEW').length}. Цифры считает система, я только объясняю.`,
      };
    },
    setLevel: async (chatId, level) => {
      this.assertOwner();
      const gr = GROUPS.find((x) => x.chatId === chatId);
      if (!gr) throw new ApiError('202002', 'Группа не найдена.', 404);
      this.levels.set(chatId, level);
      return this.groupView(gr);
    },
    deactivate: async (chatId) => {
      this.assertOwner();
      await delay();
      const gr = GROUPS.find((x) => x.chatId === chatId);
      if (!gr) throw new ApiError('202002', 'Группа не найдена.', 404);
      this.inactive.add(chatId);
      return this.groupView(gr);
    },
    membershipChecks: async () => {
      await delay();
      return this.checks;
    },
    runCheck: async () => {
      this.assertOwner();
      if (this.checkRunning) return { started: false, alreadyRunning: true };
      this.checkRunning = true;
      setTimeout(() => {
        this.checks.unshift({
          id: uid(),
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
          checked: 96 - this.archived.size,
          archived: 0,
          restored: 0,
          levelChanged: 0,
          failedGroups: [],
        });
        this.checkRunning = false;
      }, 2500);
      return { started: true, alreadyRunning: false };
    },
  };

  wordLists: AdminApi['wordLists'] = {
    list: async () => {
      await delay();
      return this.lists;
    },
    create: async (dto) => {
      await delay();
      if (dto.scope !== 'GROUP') this.assertOwner();
      return this.withItems(
        this.createList(dto.title, dto.scope, dto.groupChatId ?? null, dto.level ?? null, dto.text),
      );
    },
    one: async (id) => {
      const l = this.lists.find((x) => x.id === id);
      if (!l) throw new ApiError('204002', 'Список не найден.', 404);
      return this.withItems(l);
    },
    patch: async (id, patch) => {
      const l = this.lists.find((x) => x.id === id);
      if (!l) throw new ApiError('204002', 'Список не найден.', 404);
      if (patch.title) l.title = patch.title;
      if (patch.status) l.status = patch.status;
      if (patch.text) {
        const fresh = this.createList(
          l.title,
          l.scope,
          l.group?.chatId ?? null,
          l.level,
          patch.text,
        );
        this.lists = this.lists.filter((x) => x.id !== fresh.id);
        this.listWords.set(l.id, this.listWords.get(fresh.id) ?? []);
        if (l.coverage)
          l.coverage = { ...l.coverage, words: this.listWords.get(l.id)?.length ?? 0 };
      }
      l.updatedAt = new Date().toISOString();
      return this.withItems(l);
    },
  };

  private settingsView(): SettingView[] {
    return SETTINGS.map((s) => {
      const o = this.overrides.get(s.key);
      return {
        key: s.key,
        value: o?.value ?? s.def,
        default: s.def,
        overridden: !!o,
        updatedAt: o?.updatedAt ?? null,
      };
    });
  }

  settings: AdminApi['settings'] = {
    get: async () => {
      this.assertOwner();
      await delay();
      return { keys: SETTINGS.map((s) => s.key), settings: this.settingsView() };
    },
    update: async (values) => {
      this.assertOwner();
      await delay();
      for (const [key, value] of Object.entries(values)) {
        if (!SETTINGS.some((s) => s.key === key))
          throw new ApiError('111001', `Неизвестная настройка: ${key}`, 400);
        this.overrides.set(key, { value, updatedAt: new Date().toISOString() });
      }
      return { settings: this.settingsView() };
    },
    reset: async (key) => {
      this.assertOwner();
      this.overrides.delete(key);
      return { settings: this.settingsView() };
    },
  };

  staff: AdminApi['staff'] = {
    list: async () => {
      await delay();
      return this.staffRows;
    },
    grant: async (dto) => {
      this.assertOwner();
      const existing = this.staffRows.find((s) => s.telegramUserId === dto.telegramUserId);
      if (existing) {
        existing.role = dto.role ?? existing.role;
        existing.name = dto.name ?? existing.name;
      } else
        this.staffRows.push({
          telegramUserId: dto.telegramUserId,
          name: dto.name ?? null,
          role: dto.role ?? 'TEACHER',
          granted: true,
          groups: [],
        });
      return this.staffRows;
    },
    revoke: async (telegramUserId) => {
      this.assertOwner();
      this.staffRows = this.staffRows.filter((s) => s.telegramUserId !== telegramUserId);
      return this.staffRows;
    },
  };

  aiUsage: AdminApi['aiUsage'] = async (month) => {
    this.assertOwner();
    await delay();
    const top = [
      ['Жасур Назаров', 96_000],
      ['Малика Юсупова', 88_000],
      ['Тимур Рахимов', 71_000],
      ['Акмаль Хадиев', 64_000],
      ['Дильноза Ахмедова', 52_000],
    ] as const;
    const usage: AiUsage = {
      month: month ?? new Date().toISOString().slice(0, 7),
      costUsd: 14.2,
      tokens: 2_100_000,
      calls: 3_412,
      perActiveStudentUsd: 0.15,
      byPurpose: [
        { purpose: 'DIALOG', costUsd: 7.9, tokens: 1_200_000, calls: 1_480 },
        { purpose: 'ENRICH_WORDS', costUsd: 2.6, tokens: 410_000, calls: 310 },
        { purpose: 'AUTHENTICITY', costUsd: 2.1, tokens: 330_000, calls: 820 },
        { purpose: 'SENTENCE_CHECK', costUsd: 1.6, tokens: 160_000, calls: 802 },
      ],
      topStudents: top.map(([name, tokens]) => ({
        studentId: byName(name).id,
        name,
        tokens,
        costUsd: Math.round((tokens / 2_100_000) * 14.2 * 100) / 100,
      })),
    };
    return usage;
  };

  ai: AdminApi['ai'] = {
    ask: async (studentId, question) => {
      await delay(900);
      const s = this.find(studentId);
      const first = this.nameOf(s).split(' ')[0];
      const h = this.healthOf(s);
      const q = question.toLowerCase();
      const weakSide = s.l < s.r ? 'аудирование' : s.r < s.l ? 'чтение' : null;
      const weeksMet = (pick: 0 | 1): number =>
        s.history.slice(0, 4).filter((w) => w[pick] >= 3).length;
      let text: string;
      let copyable = false;
      if (/хуже|слаб|трудн/.test(q)) {
        text = weakSide
          ? `Хуже даётся ${weakSide}: на этой неделе ${weakSide === 'аудирование' ? `${s.l}/3 при чтении ${s.r}/3` : `${s.r}/3 при аудировании ${s.l}/3`}, и так несколько недель подряд.\n${weakSide === 'аудирование' ? 'В отчётах об аудировании понимание с первого раза 60–70%, пересказы короткие. Предложите один короткий подкаст (6 Minute English) в середине недели — обычно этого хватает, чтобы норма закрылась.' : 'Страниц мало — по 10–12 за отчёт. Можно предложить книгу полегче или разрешить короткие рассказы.'}`
          : `Обе нормы идут ровно. Слабое место скорее словарь: выучено ${s.learned} из ${s.words}.`;
      } else if (/застря|слов/.test(q)) {
        text =
          'Дольше всего на одной стадии: resourceful (стадия 2, 4 попытки), stubborn (стадия 2, 3 попытки), apparently (стадия 3 — два раза употреблено не по смыслу).\nВсе три из подкастов за август. На уроке можно дать с ними по одному предложению — после верного ответа они уйдут дальше.';
      } else if (/обратн|черновик|фидбек|feedback/.test(q)) {
        copyable = true;
        text = `${first}, за месяц ты прочитал(а) около ${s.history.slice(0, 4).reduce((n, w) => n + w[0], 0) * 14} страниц и добавил(а) ${Math.round(s.words / 3)} слов — это хорошая динамика, так держать.\nПо аудированию норма выполнена ${weeksMet(1)} недели из 4: попробуй один короткий подкаст в середине недели, чтобы не оставлять всё на выходные.\nИз слов задерживаются resourceful и stubborn — составь с ними по предложению, и они уйдут в выученные.`;
      } else {
        text = `За последние 4 недели ${first}: чтение выполнено ${weeksMet(0)} недели из 4, аудирование — ${weeksMet(1)} из 4. Слов в словаре ${s.words}, выучено ${s.learned}. Последняя активность: ${s.silent === 0 ? 'сегодня' : `${s.silent} дн. назад`}.\n${h === 'bad' ? 'Это спад: раньше нормы закрывались стабильно. Стоит поговорить лично.' : h === 'warn' ? 'Темп чуть ниже нормы, но регулярность есть — достаточно одного дополнительного отчёта в неделю.' : 'Стабильный темп, вмешательство не нужно.'}`;
      }
      const reply: ChatReply = { text, copyable };
      return reply;
    },
    askSchool: async (question) => {
      await delay(900);
      const q = question.toLowerCase();
      const mine = STUDENTS.filter(
        (s) =>
          !this.archived.has(s.id) && (this.role === 'OWNER' || s.group.teachers.includes(777)),
      );
      const met = (s: S, pick: 0 | 1): number =>
        s.history.slice(1, 4).filter((w) => w[pick] >= 3).length;
      const pct = (list: S[], pick: 0 | 1): string =>
        list.length
          ? `${Math.round((list.filter((s) => (s.history[1]?.[pick] ?? 0) >= 3).length / list.length) * 100)}%`
          : '0%';
      if (/отста|слаб|проблем|кто не/.test(q)) {
        const pick: 0 | 1 = /аудир|слуша/.test(q) ? 1 : 0;
        const behind = mine.filter((s) => met(s, pick) < 2 || this.healthOf(s) !== 'good');
        if (behind.length === 0)
          return { text: 'По фактам отстающих нет: нормы за полные недели держат все.' };
        return {
          text: `Отстают по ${pick ? 'аудированию' : 'чтению'} (${behind.length}):\n${behind
            .map(
              (s) =>
                `• ${this.nameOf(s)} (${s.group.title}) — норма ${met(s, pick)} из 3 нед.${s.silent >= 3 ? `, тишина ${s.silent} дн.` : ''}`,
            )
            .join('\n')}\nНачать стоит с тех, у кого тишина дольше всего.`,
        };
      }
      if (/сравн|групп/.test(q)) {
        const groups = GROUPS.filter((g) => this.role === 'OWNER' || g.teachers.includes(777));
        return {
          text: groups
            .map((g) => {
              const members = mine.filter((s) => s.group.chatId === g.chatId);
              return `• ${g.title} (${members.length} студ.): чтение ${pct(members, 0)}, аудирование ${pct(members, 1)} за прошлую неделю; проблемных ${g.bad}`;
            })
            .join('\n'),
        };
      }
      if (/пометк|флаг/.test(q)) {
        const flagged = mine.filter((s) => this.healthOf(s) === 'bad');
        return {
          text: flagged.length
            ? `Новые пометки есть у ${flagged.length}: ${flagged.map((s) => this.nameOf(s)).join(', ')}. Это тихие сигналы для учителя — стоит открыть входящие флагов и посмотреть отчёты.`
            : 'Новых пометок нет.',
        };
      }
      const h = { good: 0, warn: 0, bad: 0 };
      for (const s of mine) h[this.healthOf(s)] += 1;
      const missed = mine.filter((s) => (s.history[0]?.[0] ?? 0) + (s.history[0]?.[1] ?? 0) === 0);
      return {
        text: `Студентов: ${mine.length}. За прошлую неделю норму по чтению выполнили ${pct(mine, 0)}, по аудированию ${pct(mine, 1)}. Здоровье: активны ${h.good}, отстают ${h.warn}, проблема ${h.bad}. Без отчётов на этой неделе: ${missed.length}${
          missed.length
            ? ` (${missed
                .slice(0, 3)
                .map((s) => this.nameOf(s))
                .join(', ')}${missed.length > 3 ? ' и др.' : ''})`
            : ''
        }.`,
      };
    },
    parentReport: async (studentId) => {
      await delay(900);
      const s = this.find(studentId);
      const rWeeks = s.history.slice(0, 4).filter((w) => w[0] >= 3).length;
      const lWeeks = s.history.slice(0, 4).filter((w) => w[1] >= 3).length;
      const r = s.history.slice(0, 4).reduce((n, w) => n + w[0], 0);
      const l = s.history.slice(0, 4).reduce((n, w) => n + w[1], 0);
      const book = (REPORTS[s.id] ?? []).find((x) => x.type === 'READING')?.sourceTitle;
      return {
        copyable: true,
        text: `За месяц ${this.nameOf(s)} сдал(а) ${r} отчётов о чтении и ${l} об аудировании: норма по чтению выполнена ${rWeeks} недели из 4, по аудированию — ${lWeeks} из 4. Прочитано около ${r * 14} страниц${book ? ` («${book}»)` : ''}, прослушано ${l} выпусков подкастов. В словарь добавлено ${Math.round(s.words / 3)} слов, ${Math.round(s.learned / 3)} выучено.`,
      };
    },
  };

  ops: AdminApi['ops'] = {
    runReminders: async (kind) => {
      this.assertOwner();
      await delay(800);
      const active = STUDENTS.filter((s) => !this.archived.has(s.id) && !s.blocked);
      const sent =
        kind === 'CARDS'
          ? active.filter((s) => s.silent < 4).length
          : active.filter((s) => s.r < 3 || s.l < 3).length;
      const run: ReminderRun = {
        kind,
        day: isoDay(new Date()),
        candidates: active.length,
        sent,
        skipped: {
          calm: 0,
          done: active.length - sent,
          reminded: 0,
          failed: STUDENTS.filter((s) => s.blocked).length,
          notReportDay: 0,
        },
      };
      return run;
    },
    weeklySummary: async (week) => {
      await delay();
      const o = await this.overview(week);
      const missed = o.attention.filter((a) => a.week.reading === 0 && a.week.listening === 0);
      const groups = o.healthByGroup.map((g) => ({
        chatId: g.chatId,
        title: g.title,
        students: g.members,
        readingRate: 0.4 + (g.good / Math.max(1, g.members)) * 0.5,
        listeningRate: 0.3 + (g.good / Math.max(1, g.members)) * 0.4,
      }));
      const label = weekLabelOf(o.weekStart);
      const lines = [
        `Итоги недели ${label}`,
        `Студентов: ${o.stats.activeStudents}. Норма по чтению — ${Math.round(o.stats.readingRate * 100)}%, по аудированию — ${Math.round(o.stats.listeningRate * 100)}%. Карточек отвечено: ${o.stats.cardsThisWeek}.`,
        `Здоровье: ${o.healthTotals.good} активны · ${o.healthTotals.warn} отстают · ${o.healthTotals.bad} проблемных.`,
        '',
        'По группам:',
        ...groups.map(
          (g) =>
            `• ${g.title} — чтение ${Math.round(g.readingRate * 100)}%, аудирование ${Math.round(g.listeningRate * 100)}% (${g.students})`,
        ),
        '',
        `Ни одного отчёта за неделю — ${missed.length} (повод для презентации):`,
        ...missed.map(
          (m) =>
            `• ${m.name} (${m.groups.map((g) => g.title).join(', ')}) — ${m.silentDays} дн. тишины`,
        ),
        '',
        'Топ читателей:',
        ...o.topReaders.map((t, i) => `${i + 1}. ${t.name} — ${t.pages} стр.`),
        '',
        `Новых флагов на проверку: ${o.stats.newFlags} — откройте дашборд.`,
      ];
      const summary: WeeklySummary = {
        weekStart: o.weekStart,
        weekLabel: label,
        students: o.stats.activeStudents,
        readingRate: o.stats.readingRate,
        readingRateDelta: o.stats.readingRateDelta,
        listeningRate: o.stats.listeningRate,
        listeningRateDelta: o.stats.listeningRateDelta,
        cardsAnswered: o.stats.cardsThisWeek,
        health: o.healthTotals,
        groups,
        missed: missed.map((m) => ({
          id: m.id,
          name: m.name,
          groups: m.groups.map((g) => g.title).join(', '),
          silentDays: m.silentDays,
        })),
        topReaders: o.topReaders.map((t) => ({
          id: t.id,
          name: t.name,
          groups: t.groups.map((g) => g.title).join(', '),
          pages: t.pages,
        })),
        newFlags: o.stats.newFlags,
        text: lines.join('\n'),
      };
      return summary;
    },
    runWeeklySummary: async () => {
      this.assertOwner();
      await delay(800);
      const summary = await this.ops.weeklySummary('last');
      return { summary, flagged: summary.missed.length, sentTo: [1, 777] };
    },
    lexiconGaps: async () => {
      this.assertOwner();
      return { lemmas: this.lexiconGaps };
    },
    enrichMissing: async () => {
      this.assertOwner();
      const queued = this.lexiconGaps;
      setTimeout(() => (this.lexiconGaps = 0), 3000);
      return { queued };
    },
    unmeasuredReports: async () => {
      this.assertOwner();
      return { reports: this.unmeasured };
    },
    remeasureReports: async () => {
      this.assertOwner();
      const queued = Math.min(this.unmeasured, 300);
      setTimeout(() => (this.unmeasured -= queued), 3000);
      return { queued };
    },
  };
}

function weekLabelOf(weekStart: string): string {
  const start = new Date(`${weekStart}T12:00:00`);
  const end = new Date(start.getTime() + 6 * DAY);
  const m = (x: Date): string =>
    new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(x).replace('.', '');
  return m(start) === m(end)
    ? `${start.getDate()}–${end.getDate()} ${m(end)}`
    : `${start.getDate()} ${m(start)} – ${end.getDate()} ${m(end)}`;
}
