/**
 * Dashboard API: shapes returned by `/admin/*` (backend `infra/api/admin/serializers.ts`)
 * and the two implementations — `HttpAdminApi` (real backend, JWT from the Telegram Login
 * Widget) and `MockAdminApi` (mock.ts, the demo). Keep the types in sync by hand.
 */
import {
  ApiError,
  type ApiRole,
  type GroupLevel,
  type Report,
  type VocabularySummary,
  type Week,
  type Word,
} from '../api/types';
import { shellDict } from '../i18n/admin/shell';
import { common } from '../i18n/common';
import { tr } from '../i18n/t';

export type Health = 'good' | 'warn' | 'bad';
export type StudentStatus = 'PENDING_NAME' | 'ACTIVE' | 'ARCHIVED';
export type FlagKind =
  | 'POSSIBLE_AI'
  | 'STYLE_MISMATCH'
  | 'TOO_POLISHED'
  | 'PCT_JUMP'
  | 'GENERIC_RETELLING'
  | 'REPEATED_RETELLING'
  | 'FORWARDED'
  | 'SPOT_CHECK_FAILED'
  | 'NORM_MISSED_WEEK'
  | 'NO_NEW_WORDS';
/** REVIEWED is the legacy "seen" of the old cards; a decision now is CONFIRMED or DISMISSED. */
export type FlagStatus = 'NEW' | 'REVIEWED' | 'CONFIRMED' | 'DISMISSED';
export type WordListScope = 'GROUP' | 'LEVEL' | 'ALL';
export type WordListStatus = 'ACTIVE' | 'CLOSED';
export type StaffRole = 'OWNER' | 'TEACHER';

export interface GroupRef {
  chatId: number;
  title: string;
}

export interface StudentRef {
  id: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  username: string | null;
  status: StudentStatus;
  level: GroupLevel | null;
  groups: GroupRef[];
}

export interface WeekCounts {
  reading: number;
  listening: number;
  readingNorm: number;
  listeningNorm: number;
}

export interface StudentRow extends StudentRef {
  health: Health;
  silentDays: number;
  dmBlocked: boolean;
  lastActivityAt: string | null;
  registeredAt: string;
  week: WeekCounts;
  words: { total: number; learned: number };
  newFlags: number;
}

export interface StudentDetail extends StudentRef {
  telegramUserId: number;
  health: Health;
  silentDays: number;
  dmBlocked: boolean;
  manualAccess: boolean;
  archiveReason: string | null;
  archivedAt: string | null;
  calmUntil: string | null;
  lastActivityAt: string | null;
  registeredAt: string;
}

export interface AdminReport extends Report {
  rawText?: string;
  isForwarded?: boolean;
}

/** D7: one report in full — `GET /admin/reports/:id`. */
export interface ReportFull extends AdminReport {
  rawText: string;
  isForwarded: boolean;
  /** Submission window of the week (1–3) the report filled; null before the windows existed. */
  slot: number | null;
  /** The fields the AI parsed, as stored. */
  parsed: Record<string, unknown> | null;
  aiMetrics: ReportMetrics | null;
  /** How the text was typed in the Mini App; null for reports without the counters. */
  input?: InputView | null;
  /** The words this report put into the dictionary. */
  words: Word[];
  flags: Array<{ id: string; status: FlagStatus; kinds: FlagKind[] }>;
}

/** A statement of the check with the exact quote it rests on (verified against the text). */
export interface FlagClaim {
  statement: string;
  quote: string;
  previousQuote?: string;
}

export interface ReportMetrics {
  words: number;
  errorsPer100: number;
  advanced: number;
}

/** The Mini App's typing counters of a report and what they mean (mirrors `inputView`). */
export interface InputView {
  typingMs: number;
  typedChars: number;
  pastedChars: number;
  pastes: number;
  chunkChars: number;
  maxChunk: number;
  deletions: number;
  sessions: number;
  blocked: number;
  /** Share of the text that was not typed key by key, 0..1. */
  insertedShare: number;
  charsPerMinute: number | null;
  tooFast: boolean;
}

export type StyleMarkerId =
  'TENSE' | 'BOOKISH' | 'NO_COLLOQUIAL' | 'PUNCT' | 'STRUCTURE' | 'LONG_SENTENCES';

/** ТЗ v3 §3.6: everything the Possible AI card shows; counted by code on the server. */
export interface PossibleAiDetails {
  groups: Array<'A' | 'B' | 'C'>;
  /**
   * `groups` = two groups of three; `clean` = a very clean report alone; `clean-profile` = a
   * very clean report of a student whose own reports have always been clean and whom the
   * teacher has not checked yet (compared with the level norm, `errors.level`); `sample` = a
   * very clean report of a student who makes errors in the class sample (§3.7).
   */
  trigger?: 'groups' | 'clean' | 'clean-profile' | 'sample';
  weight: number;
  basis: 'profile' | 'level';
  profileReports: number;
  errors: { now: number; usual: number; typicalGone: string[]; level?: number };
  aboveLevel: string[];
  style: Array<{ id: StyleMarkerId; evidence: string[] }>;
  fragment: {
    text: string;
    marks: Array<{ start: number; end: number; kind: 'level' | 'style' }>;
  } | null;
  ask: string[];
  errorQuotes: string[];
  /** The class sample the report was compared with, when the student had a fresh one. */
  sample?: { writtenOn: string; words: number; errorsPer100: number };
}

/** ТЗ v3 §3.7: a text the student wrote in class; reports are compared with the newest one. */
export interface ClassSample {
  id: string;
  studentId: string;
  /** Local day `YYYY-MM-DD`. */
  writtenOn: string;
  note: string | null;
  text: string;
  addedAt: string;
  /** False = too short to measure, or the model was not reached ("Measure" retries). */
  measured: boolean;
  words: number | null;
  errorsPer100: number | null;
  /** The error categories he makes most in class. */
  typical: string[];
  /** Too old to set the norm: a new one is needed. */
  expired: boolean;
}

export type SampleNeed = 'CONFIRMED' | 'ALWAYS_CLEAN' | 'EXPIRED' | 'FEW_REPORTS';

/** Who should write a class sample first, and why. */
export interface SampleNeeds {
  students: number;
  rows: Array<{ student: StudentRef; need: SampleNeed; sample: ClassSample | null }>;
}

/** What the card carries besides the reasons: numbers and the quotes behind them. */
export interface FlagDetails {
  reasons?: Partial<Record<FlagKind, string>>;
  claims?: Partial<Record<FlagKind, FlagClaim[]>>;
  metrics?: ReportMetrics;
  baseline?: { reports: number; errorsPer100: number; advanced: number };
  errors?: string[];
  advancedQuotes?: string[];
  possibleAi?: PossibleAiDetails;
  /** SPOT_CHECK_FAILED (F7): the question, the student's answer and the fragment the grader relied on. */
  spotCheck?: {
    question: string;
    answer: string | null;
    verdict: 'OK' | 'VAGUE' | 'WRONG' | 'NO_ANSWER';
    quote: string | null;
  };
}

export interface FlagView {
  id: string;
  /** The first signal; `kinds` holds all of them — one card per report. */
  kind: FlagKind;
  kinds: FlagKind[];
  reasons: Partial<Record<FlagKind, string>>;
  details: FlagDetails;
  /** Possible AI: the strength of the card; the list is sorted by it. */
  weight?: number | null;
  /** Possible AI: beyond the weekly limit of cards — shown folded. */
  overLimit?: boolean;
  /** The typing counters of the flagged report. */
  input?: InputView | null;
  /** Possible AI: the student's newest class sample, to read next to the report. */
  classSample?: ClassSample | null;
  status: FlagStatus;
  reason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  student: StudentRef | null;
  report: AdminReport | null;
}

export interface FlagDetail extends FlagView {
  previousReports: AdminReport[];
}

export interface StudentCard {
  student: StudentDetail;
  calendar: Week[];
  words: VocabularySummary;
  flags: FlagView[];
  recentReports: Report[];
  canEdit: boolean;
}

export interface RecheckResult extends StudentCard {
  action: string;
  levelChanged: boolean;
  failedGroups: number[];
}

export interface Overview {
  weekStart: string;
  generatedAt: string;
  /** Windows of the shown week that are over: the norm rates are "on track by these". */
  windows?: { closed: number; total: number };
  stats: {
    activeStudents: number;
    /** Imported students who have not opened the Mini App and entered their name yet. */
    pendingStudents: number;
    archivedStudents: number;
    groups: number;
    readingRate: number;
    readingRateDelta: number;
    listeningRate: number;
    listeningRateDelta: number;
    cardsThisWeek: number;
    newFlags: number;
    /** D1: flags raised in the shown week, any status — "9 new of 17 raised". */
    flagsRaisedThisWeek?: number;
    /** D1: raw report counts of the shown week and the one before (not windows). */
    reportsThisWeek?: { total: number; reading: number; listening: number };
    reportsLastWeek?: { total: number; reading: number; listening: number };
    /** D1, owner only: this month's AI spend so far; null for a teacher. */
    aiMonth?: { costUsd: number; tokens: number; calls: number } | null;
  };
  healthByGroup: Array<{
    chatId: number;
    title: string;
    level: GroupLevel | null;
    good: number;
    warn: number;
    bad: number;
    /** Registered (ACTIVE) members — the ones the health bar is about. */
    members: number;
    /** Members still to register. */
    pending: number;
  }>;
  healthTotals: { good: number; warn: number; bad: number };
  history: Array<{ weekStart: string; reading: number; listening: number; students: number }>;
  /** D3: ranked by the norm (met → windows → reports → pages); confirmed flags exclude. */
  topReaders: Array<
    StudentRef & { pages: number; reports: number; normMet?: boolean; week?: WeekCounts }
  >;
  /** D2: the 20 newest reports of the scope, a feed instead of counters. */
  latestReports?: Array<
    Report & { student: (StudentRef & { health: Health }) | null; week: WeekCounts }
  >;
  attention: Array<
    StudentRef & {
      health: Health;
      silentDays: number;
      dmBlocked: boolean;
      noReportsForWeeks: number;
      week: WeekCounts;
    }
  >;
}

export interface GroupView {
  chatId: number;
  /** The owner's name for the group when set (D12), else the Telegram title. */
  title: string;
  /** The chat's title in Telegram when the owner gave the group another name; null otherwise. */
  telegramTitle?: string | null;
  level: GroupLevel | null;
  isActive: boolean;
  members: number;
  teachers: Array<{ telegramUserId: number; name: string | null }>;
  teachersRefreshedAt: string | null;
  week: {
    reading: number;
    listening: number;
    students: number;
    /** Windows of the running week that are over: the rates are "on track by these". */
    windowsClosed?: number;
    windows?: number;
  } | null;
  createdAt: string;
}

/** ТЗ v3 §4: the No report table of one week. */
export interface NoReportTable {
  weekStart: string;
  /** Last week is final; the running week changes as windows close. */
  final: boolean;
  windows: { closed: number; total: number };
  norm: { reading: number; listening: number };
  students: number;
  today: string;
  rows: NoReportRow[];
}

export interface PresentationMarks {
  assigned: { id: string; assignedOn: string | null } | null;
  lastDone: { id: string; doneOn: string } | null;
  doneCount: number;
}

export interface NoReportRow {
  student: StudentRef;
  reading: number;
  listening: number;
  presentation: PresentationMarks;
}

/** D12: one group's page. */
export interface GroupDetail {
  group: GroupView;
  stats: {
    weekStart: string;
    members: number;
    pending: number;
    archived: number;
    week: { reading: number; listening: number };
    lastWeek: { reading: number; listening: number };
    reportsThisWeek: number;
    newFlags: number;
    health: { good: number; warn: number; bad: number };
  };
  /** Registered members, worst health first. */
  members: StudentRow[];
  /** Imported members who have not opened the Mini App yet. */
  pending: StudentRef[];
}

export interface MembershipCheck {
  id: string;
  startedAt: string;
  finishedAt: string | null;
  checked: number;
  archived: number;
  restored: number;
  levelChanged: number;
  failedGroups: number[];
}

export interface ListCoverage {
  studentsAddressed: number;
  words: number;
  studentsAdded: number;
  wordsAdded: number;
  wordsLearned: number;
  studentsHidden: number;
}

export interface WordListView {
  id: string;
  title: string;
  scope: WordListScope;
  group: GroupRef | null;
  level: GroupLevel | null;
  status: WordListStatus;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  coverage: ListCoverage | null;
  items?: Array<{ id: string; word: string; translation: string | null }>;
}

export interface CreateWordList {
  title: string;
  scope: WordListScope;
  groupChatId?: number;
  level?: GroupLevel;
  text: string;
}

export interface SettingView {
  key: string;
  value: unknown;
  default: unknown;
  overridden: boolean;
  updatedAt: string | null;
}

export interface StaffMember {
  telegramUserId: number;
  name: string | null;
  role: StaffRole;
  granted: boolean;
  groups: GroupRef[];
}

export interface AiUsage {
  month: string;
  costUsd: number;
  tokens: number;
  calls: number;
  perActiveStudentUsd: number;
  byPurpose: Array<{ purpose: string; costUsd: number; tokens: number; calls: number }>;
  topStudents: Array<{ studentId: string; name: string | null; costUsd: number; tokens: number }>;
}

export interface StaffLoginResult {
  token: string;
  roles: ApiRole[];
  /** Display name from Telegram, for the dashboard header. */
  name: string | null;
}

export interface StudentsQuery {
  q?: string;
  health?: Health;
  status?: StudentStatus;
  groupChatId?: number;
}

export interface Page<T> {
  data: T[];
  meta: { nextCursor: string | null };
}

export interface ChatReply {
  text: string;
  /** A draft the teacher can copy (feedback for the student, parents' report). */
  copyable: boolean;
}

export interface ChatTurn {
  role: 'teacher' | 'ai';
  text: string;
}

export interface ReminderRun {
  kind: 'CARDS' | 'REPORTS';
  day: string;
  candidates: number;
  sent: number;
  skipped: { calm: number; done: number; reminded: number; failed: number; notReportDay: number };
}

export interface WeeklySummary {
  weekStart: string;
  weekLabel: string;
  students: number;
  readingRate: number;
  readingRateDelta: number;
  listeningRate: number;
  listeningRateDelta: number;
  cardsAnswered: number;
  health: { good: number; warn: number; bad: number };
  groups: Array<{
    chatId: number;
    title: string;
    students: number;
    readingRate: number;
    listeningRate: number;
  }>;
  missed: Array<{ id: string; name: string; groups: string; silentDays: number }>;
  topReaders: Array<{ id: string; name: string; groups: string; pages: number }>;
  newFlags: number;
  /** The Telegram text as the owner / teacher would receive it. */
  text: string;
}

export interface AdminApi {
  /** Stage 8 features the backend does not serve yet; the demo has them. */
  readonly features: { teacherChat: boolean; parentReport: boolean };
  auth: {
    /** The bot sends the owner a one-time 6-digit code in Telegram. */
    requestCode(): Promise<{ expiresAt: string }>;
    /** The code from the bot → staff JWT. */
    verifyCode(code: string): Promise<StaffLoginResult>;
  };
  overview(week: 'this' | 'last'): Promise<Overview>;
  reports: {
    /** D7: any report of a visible student, in full. */
    one(id: string): Promise<ReportFull>;
  };
  students: {
    list(query: StudentsQuery): Promise<StudentRow[]>;
    one(id: string): Promise<StudentCard>;
    reports(id: string, limit: number, cursor?: string): Promise<Page<AdminReport>>;
    words(id: string): Promise<Word[]>;
    /** W5: remove a word from the student's dictionary (the row stays as REMOVED). */
    removeWord(id: string, wordId: string): Promise<Word>;
    /** The teacher corrects a word's spelling and/or translation. */
    editWord(
      id: string,
      wordId: string,
      patch: { word?: string; translation?: string },
    ): Promise<Word>;
    /** D9: the whole dictionary as a file body — archived students too. */
    exportWords(id: string, format: 'csv' | 'txt'): Promise<{ filename: string; content: string }>;
    rename(id: string, displayName: string | null): Promise<StudentCard>;
    archive(id: string): Promise<StudentCard>;
    restore(id: string): Promise<StudentCard>;
    recheck(id: string): Promise<RecheckResult>;
  };
  flags: {
    list(query: {
      status?: FlagStatus;
      kind?: FlagKind;
      studentId?: string;
      /** `active` (default) = the kinds in use, `disabled` = the switched-off ones. */
      kinds?: 'active' | 'disabled' | 'all';
    }): Promise<FlagView[]>;
    one(id: string): Promise<FlagDetail>;
    review(id: string, status: 'CONFIRMED' | 'DISMISSED'): Promise<FlagView>;
  };
  /** ТЗ v3 §3.7: class samples — the text written in front of the teacher. */
  samples: {
    list(studentId: string): Promise<ClassSample[]>;
    add(
      studentId: string,
      body: { text: string; writtenOn?: string; note?: string },
    ): Promise<ClassSample>;
    /**
     * Read a photo of the sheet word for word (mistakes kept, unreadable words as `[?]`).
     * Nothing is saved: the teacher checks the text against the sheet, then adds the sample.
     */
    transcribe(
      studentId: string,
      body: { image: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' },
    ): Promise<{ text: string; unreadable: number }>;
    /** Measure again a sample the model did not reach the first time. */
    measure(id: string): Promise<ClassSample>;
    remove(id: string): Promise<{ removed: true }>;
    needed(): Promise<SampleNeeds>;
  };
  /** ТЗ v3 §4: who did not meet the weekly norm, and the presentations for it. */
  noReport: {
    table(week: 'this' | 'last'): Promise<NoReportTable>;
    mark(
      studentId: string,
      action: 'assign' | 'done',
      date?: string,
      weekStart?: string,
    ): Promise<PresentationMarks>;
    unmark(presentationId: string): Promise<{ id: string; removed: boolean }>;
  };
  groups: {
    list(): Promise<GroupView[]>;
    /** D12: the group page. */
    one(chatId: number): Promise<GroupDetail>;
    /** D12, owner: the group's own name in the dashboard; empty = the Telegram title again. */
    rename(chatId: number, title: string): Promise<GroupView>;
    /** D12: the school AI narrowed to this group. */
    ask(chatId: number, question: string, history: ChatTurn[]): Promise<{ text: string }>;
    setLevel(chatId: number, level: GroupLevel): Promise<GroupView>;
    /** Owner: hide a group the bot is no longer in (it comes back by itself when the bot is re-added). */
    deactivate(chatId: number): Promise<GroupView>;
    membershipChecks(): Promise<MembershipCheck[]>;
    runCheck(): Promise<{ started: boolean; alreadyRunning: boolean }>;
  };
  wordLists: {
    list(): Promise<WordListView[]>;
    create(dto: CreateWordList): Promise<WordListView>;
    one(id: string): Promise<WordListView>;
    patch(
      id: string,
      patch: { title?: string; status?: WordListStatus; text?: string },
    ): Promise<WordListView>;
  };
  settings: {
    get(): Promise<{ keys: string[]; settings: SettingView[] }>;
    update(values: Record<string, unknown>): Promise<{ settings: SettingView[] }>;
    reset(key: string): Promise<{ settings: SettingView[] }>;
  };
  staff: {
    list(): Promise<StaffMember[]>;
    grant(dto: {
      telegramUserId: number;
      role?: StaffRole;
      name?: string | null;
    }): Promise<StaffMember[]>;
    revoke(telegramUserId: number): Promise<StaffMember[]>;
  };
  aiUsage(month?: string): Promise<AiUsage>;
  ai: {
    /** Teacher's per-student chat (AiPurpose.TEACHER_CHAT). */
    ask(studentId: string, question: string, history: ChatTurn[]): Promise<ChatReply>;
    /** Parents' report for the current month (AiPurpose.PARENT_REPORT). */
    parentReport(studentId: string): Promise<ChatReply>;
    /** The school-wide AI (AiPurpose.SCHOOL_CHAT): the owner about the school, a teacher about their groups. */
    askSchool(question: string, history: ChatTurn[]): Promise<{ text: string }>;
  };
  ops: {
    /** Owner: send today's reminders now. */
    runReminders(kind: 'CARDS' | 'REPORTS'): Promise<ReminderRun>;
    weeklySummary(week: 'this' | 'last'): Promise<WeeklySummary>;
    /** Owner: flag last week's no-shows and send the summary now. */
    runWeeklySummary(): Promise<{ summary: WeeklySummary; flagged: number; sentTo: number[] }>;
    /** Owner: distinct words of the school without an AI translation / CEFR (no lexicon entry). */
    lexiconGaps(): Promise<{ lemmas: number }>;
    /** Owner: enrich those words in the background; poll lexiconGaps() for progress. */
    enrichMissing(): Promise<{ queued: number }>;
    /** Owner: reports not measured for the Possible AI profile yet. */
    unmeasuredReports(): Promise<{ reports: number }>;
    /** Owner: measure them in the background (up to 300 a run); poll unmeasuredReports(). */
    remeasureReports(): Promise<{ queued: number }>;
  };
}

type TokenSource = () => string | null;

export class HttpAdminApi implements AdminApi {
  readonly features = { teacherChat: true, parentReport: true };

  constructor(
    private readonly baseUrl: string,
    private readonly token: TokenSource,
    private readonly onUnauthorized?: () => void,
  ) {}

  private async call<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Record<string, unknown>,
  ): Promise<T> {
    const url = new URL(this.baseUrl + path, window.location.origin);
    if (query)
      for (const [k, v] of Object.entries(query))
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = this.token();
    if (token) headers.Authorization = `Bearer ${token}`;

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('NETWORK', tr(shellDict, 'networkError'), 0);
    }
    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (!res.ok) {
      const err = (
        json as { error?: { code?: string; message?: string; details?: unknown } } | null
      )?.error;
      if (res.status === 401) this.onUnauthorized?.();
      throw new ApiError(
        err?.code ?? String(res.status),
        err?.message ?? tr(common, 'httpError', { status: res.status }),
        res.status,
        err?.details,
      );
    }
    const envelope = json as { data?: T; meta?: unknown } | null;
    if (envelope && typeof envelope === 'object' && 'meta' in envelope) return envelope as T;
    return (envelope?.data ?? null) as T;
  }

  auth: AdminApi['auth'] = {
    requestCode: () => this.call('POST', '/auth/code/request'),
    verifyCode: (code) => this.call('POST', '/auth/code/verify', { code }),
  };

  overview: AdminApi['overview'] = (week) =>
    this.call('GET', '/admin/overview', undefined, { week });

  reports: AdminApi['reports'] = {
    one: (id) => this.call('GET', `/admin/reports/${id}`),
  };

  students: AdminApi['students'] = {
    list: (query) => this.call('GET', '/admin/students', undefined, { ...query }),
    one: (id) => this.call('GET', `/admin/students/${id}`),
    reports: (id, limit, cursor) =>
      this.call('GET', `/admin/students/${id}/reports`, undefined, { limit, cursor }),
    words: (id) => this.call('GET', `/admin/students/${id}/words`),
    removeWord: (id, wordId) => this.call('DELETE', `/admin/students/${id}/words/${wordId}`),
    editWord: (id, wordId, patch) =>
      this.call('PATCH', `/admin/students/${id}/words/${wordId}`, patch),
    exportWords: (id, format) =>
      this.call('GET', `/admin/students/${id}/words/export`, undefined, { format }),
    rename: (id, displayName) => this.call('PATCH', `/admin/students/${id}`, { displayName }),
    archive: (id) => this.call('POST', `/admin/students/${id}/archive`),
    restore: (id) => this.call('POST', `/admin/students/${id}/restore`),
    recheck: (id) => this.call('POST', `/admin/students/${id}/recheck`),
  };

  flags: AdminApi['flags'] = {
    list: (query) => this.call('GET', '/admin/flags', undefined, { ...query }),
    one: (id) => this.call('GET', `/admin/flags/${id}`),
    review: (id, status) => this.call('POST', `/admin/flags/${id}/review`, { status }),
  };

  samples: AdminApi['samples'] = {
    list: (studentId) => this.call('GET', `/admin/students/${studentId}/samples`),
    add: (studentId, body) => this.call('POST', `/admin/students/${studentId}/samples`, body),
    transcribe: (studentId, body) =>
      this.call('POST', `/admin/students/${studentId}/samples/transcribe`, body),
    measure: (id) => this.call('POST', `/admin/samples/${id}/measure`),
    remove: (id) => this.call('DELETE', `/admin/samples/${id}`),
    needed: () => this.call('GET', '/admin/samples/needed'),
  };

  noReport: AdminApi['noReport'] = {
    table: (week) => this.call('GET', '/admin/no-report', undefined, { week }),
    mark: (studentId, action, date, weekStart) =>
      this.call('POST', `/admin/students/${studentId}/presentations`, { action, date, weekStart }),
    unmark: (id) => this.call('DELETE', `/admin/presentations/${id}`),
  };

  groups: AdminApi['groups'] = {
    list: () => this.call('GET', '/admin/groups'),
    one: (chatId) => this.call('GET', `/admin/groups/${chatId}`),
    rename: (chatId, title) => this.call('PATCH', `/admin/groups/${chatId}`, { title }),
    ask: (chatId, question, history) =>
      this.call('POST', `/admin/groups/${chatId}/chat`, { question, history }),
    setLevel: (chatId, level) => this.call('PATCH', `/admin/groups/${chatId}`, { level }),
    deactivate: (chatId) => this.call('PATCH', `/admin/groups/${chatId}`, { isActive: false }),
    membershipChecks: () => this.call('GET', '/admin/membership-checks'),
    runCheck: () => this.call('POST', '/admin/membership-checks/run'),
  };

  wordLists: AdminApi['wordLists'] = {
    list: () => this.call('GET', '/admin/word-lists'),
    create: (dto) => this.call('POST', '/admin/word-lists', dto),
    one: (id) => this.call('GET', `/admin/word-lists/${id}`),
    patch: (id, patch) => this.call('PATCH', `/admin/word-lists/${id}`, patch),
  };

  settings: AdminApi['settings'] = {
    get: () => this.call('GET', '/admin/settings'),
    update: (values) => this.call('PATCH', '/admin/settings', { values }),
    reset: (key) => this.call('DELETE', `/admin/settings/${encodeURIComponent(key)}`),
  };

  staff: AdminApi['staff'] = {
    list: () => this.call('GET', '/admin/staff'),
    grant: (dto) => this.call('POST', '/admin/staff', dto),
    revoke: (telegramUserId) => this.call('DELETE', `/admin/staff/${telegramUserId}`),
  };

  aiUsage: AdminApi['aiUsage'] = (month) =>
    this.call('GET', '/admin/ai-usage', undefined, { month });

  ai: AdminApi['ai'] = {
    ask: async (studentId, question, history) => {
      const r = await this.call<{ text: string; draft: boolean }>(
        'POST',
        `/admin/students/${studentId}/chat`,
        { question, history },
      );
      return { text: r.text, copyable: r.draft };
    },
    parentReport: async (studentId) => {
      const r = await this.call<{ text: string }>(
        'POST',
        `/admin/students/${studentId}/parent-report`,
        {},
      );
      return { text: r.text, copyable: true };
    },
    askSchool: (question, history) => this.call('POST', '/admin/chat', { question, history }),
  };

  ops: AdminApi['ops'] = {
    runReminders: (kind) => this.call('POST', '/admin/reminders/run', { kind }),
    weeklySummary: (week) => this.call('GET', '/admin/weekly-summary', undefined, { week }),
    runWeeklySummary: () => this.call('POST', '/admin/weekly-summary/run'),
    lexiconGaps: () => this.call('GET', '/admin/words/lexicon-gaps'),
    enrichMissing: () => this.call('POST', '/admin/words/enrich-missing'),
    unmeasuredReports: () => this.call('GET', '/admin/reports/unmeasured'),
    remeasureReports: () => this.call('POST', '/admin/reports/remeasure'),
  };
}
