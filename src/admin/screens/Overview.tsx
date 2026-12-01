import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { overviewDict } from '../../i18n/admin/overview';
import { type Params, plural, useT } from '../../i18n/t';
import {
  Button,
  Card,
  Cell,
  HealthDot,
  ListGroup,
  SegmentedControl,
  StatTile,
} from '../../ui/components';
import type { Overview } from '../api';
import {
  delta,
  fmtRelative,
  fmtTime,
  fmtWeek,
  groupsOf,
  HEALTH_TONE,
  money,
  num,
  pages,
  pct,
  reportMeta,
  silence,
  tokensShort,
} from '../format';
import { ErrorBox, Loading, PageHead, Shell } from '../Shell';
import { useAdminApi, useIsOwner } from '../session';
import { ReportDialog, WeekPills } from './ReportDialog';

/** 11 · Обзор недели. */
export function OverviewScreen() {
  const t = useT(overviewDict);
  const api = useAdminApi();
  const [week, setWeek] = useState<'this' | 'last'>('this');
  const q = useQuery({ queryKey: ['overview', week], queryFn: () => api.overview(week) });
  const o = q.data;
  const updated = o ? fmtTime(new Date(o.generatedAt)) : '';
  return (
    <Shell>
      <PageHead
        title={t('title')}
        subtitle={o ? t('updated', { week: fmtWeek(o.weekStart), time: updated }) : '…'}
        aside={
          <SegmentedControl
            desktop
            value={week}
            onChange={setWeek}
            label={t('period')}
            options={[
              { value: 'this', label: t('thisWeek') },
              { value: 'last', label: t('lastWeek') },
            ]}
          />
        }
      />
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} retry={() => q.refetch()} /> : null}
      {o ? <Body o={o} /> : null}
    </Shell>
  );
}

/** "4 отчёта" with the right plural. */
type OverviewKey = keyof typeof overviewDict.ru;
function reportsCount(n: number, t: (key: OverviewKey, params?: Params) => string): string {
  return `${n} ${plural(n, {
    ru: [t('reportsOne'), t('reportsFew'), t('reportsMany')],
    en: [t('reportsOne'), t('reportsFew')],
  })}`;
}

function Body({ o }: { o: Overview }) {
  const t = useT(overviewDict);
  const owner = useIsOwner();
  const r = delta(o.stats.readingRateDelta);
  const l = delta(o.stats.listeningRateDelta);
  const perStudent =
    o.stats.activeStudents > 0 ? Math.round(o.stats.cardsThisWeek / o.stats.activeStudents) : 0;
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState<{
    id: string;
    student: { id: string; name: string } | null;
  } | null>(null);
  // D3: the post names the norm, not pages — pages are the tie-break only.
  const topDetail = (x: Overview['topReaders'][number]): string => {
    const parts = [
      x.normMet
        ? t('normMet')
        : x.week
          ? t('normPart', {
              reading: x.week.reading,
              readingNorm: x.week.readingNorm,
              listening: x.week.listening,
              listeningNorm: x.week.listeningNorm,
            })
          : null,
      reportsCount(x.reports, t),
      x.pages > 0 ? pages(x.pages) : null,
    ];
    return parts.filter((p): p is string => p !== null).join(', ');
  };
  const topText = o.topReaders
    .map((x, i) => t('topLine', { n: i + 1, name: x.name, detail: topDetail(x) }))
    .join('\n');
  const copyTop = () => {
    void navigator.clipboard?.writeText(
      `${t('topHeading', { week: fmtWeek(o.weekStart) })}\n${topText}`,
    );
    setCopied(true);
  };
  // D1: one tile per question the owner asks on Monday morning.
  const reports = o.stats.reportsThisWeek;
  const lastReports = o.stats.reportsLastWeek;
  const reportsDiff = reports && lastReports ? reports.total - lastReports.total : 0;
  const gapPp = Math.round((o.stats.readingRate - o.stats.listeningRate) * 100);
  const raised = o.stats.flagsRaisedThisWeek;
  const ai = owner ? o.stats.aiMonth : null;
  const tiles = 5 + (ai ? 1 : 0);
  // v3 §5: the running week is measured by its closed windows; before the first closes — a dash.
  const win = o.windows;
  const nothingYet = win?.closed === 0;
  const midWeek = win !== undefined && win.closed > 0 && win.closed < win.total;
  return (
    <>
      <div className={`ad-grid ad-grid-${tiles}`}>
        <StatTile
          label={t('activeStudents')}
          value={num(o.stats.activeStudents)}
          note={t(o.stats.pendingStudents > 0 ? 'groupsPendingArchived' : 'groupsArchived', {
            groups: `${o.stats.groups} ${plural(o.stats.groups, {
              ru: [t('groupOne'), t('groupFew'), t('groupMany')],
              en: [t('groupOne'), t('groupFew')],
            })}`,
            pending: o.stats.pendingStudents,
            archived: o.stats.archivedStudents,
          })}
        />
        {reports ? (
          <StatTile
            label={t('reportsWeek')}
            value={num(reports.total)}
            note={
              <>
                {t('reportsBreakdown', { reading: reports.reading, listening: reports.listening })}
                <br />
                {reportsDiff === 0
                  ? t('sameAsLastWeek')
                  : t('vsLastWeek', {
                      sign: reportsDiff > 0 ? '+' : '−',
                      n: Math.abs(reportsDiff),
                    })}
              </>
            }
            noteTone={reportsDiff > 0 ? 'good' : reportsDiff < 0 ? 'bad' : undefined}
          />
        ) : null}
        <StatTile
          label={t('norms')}
          value={
            <span style={{ whiteSpace: 'nowrap', fontSize: '0.78em' }}>
              {nothingYet ? '—' : pct(o.stats.readingRate)}
              <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}> · </span>
              {nothingYet ? '—' : pct(o.stats.listeningRate)}
            </span>
          }
          note={
            nothingYet ? (
              t('noWindowsYet')
            ) : midWeek && win ? (
              <>
                {t('onTrack', { closed: win.closed, total: win.total })}
                <br />
                {gapPp > 0
                  ? t('listeningLags', { n: gapPp })
                  : gapPp < 0
                    ? t('listeningLeads', { n: -gapPp })
                    : t('normsEven')}
              </>
            ) : (
              <>
                {t('deltas', { r: r.pp, l: l.pp })}
                <br />
                {gapPp > 0
                  ? t('listeningLags', { n: gapPp })
                  : gapPp < 0
                    ? t('listeningLeads', { n: -gapPp })
                    : t('normsEven')}
              </>
            )
          }
          noteTone={gapPp >= 15 ? 'bad' : undefined}
        />
        <StatTile
          label={t('cardsWeek')}
          value={num(o.stats.cardsThisWeek)}
          note={t('perStudent', { n: perStudent })}
        />
        <StatTile
          label={t('newFlags')}
          value={o.stats.newFlags}
          tone={o.stats.newFlags > 0 ? 'bad' : undefined}
          note={
            <>
              {raised !== undefined ? (
                <>
                  {t('flagsRaised', { n: raised })}
                  <br />
                </>
              ) : null}
              <Link to="/flags">{t('openInbox')}</Link>
            </>
          }
        />
        {ai ? (
          <StatTile
            label={t('aiMonth')}
            value={money(ai.costUsd)}
            note={t('aiNote', { tokens: tokensShort(ai.tokens), calls: num(ai.calls) })}
          />
        ) : null}
      </div>

      <div className="ad-grid ad-grid-2">
        <Card desktop title={t('healthByGroup')}>
          <div
            style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--ink-2)', marginTop: -8 }}
          >
            <HealthDot status="good" />
            <HealthDot status="warn" />
            <span className="tr tr-health" style={{ color: 'var(--ink-3)' }}>
              <span
                className="tr-health-dot"
                aria-hidden="true"
                style={{ background: 'var(--ink-3)' }}
              />
              {t('pendingLegend')}
            </span>
            <HealthDot status="bad" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {o.healthByGroup.map((g) => (
              <div
                key={g.chatId}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '110px minmax(0, 1fr) 104px',
                  gap: 12,
                  alignItems: 'center',
                }}
              >
                <Link
                  to={`/students?group=${g.chatId}`}
                  style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}
                >
                  {g.title}
                </Link>
                <div
                  style={{ display: 'flex', gap: 2, height: 12 }}
                  role="img"
                  aria-label={t('groupHealthAria', {
                    title: g.title,
                    good: g.good,
                    warn: g.warn,
                    pending: g.pending,
                    bad: g.bad,
                  })}
                >
                  {g.members + g.pending === 0 ? (
                    <span style={{ flexGrow: 1, background: 'var(--line)', borderRadius: 3 }} />
                  ) : null}
                  <span
                    title={t('activeN', { n: g.good })}
                    style={{
                      flexGrow: g.good,
                      flexBasis: 0,
                      background: 'var(--good)',
                      borderRadius: 3,
                    }}
                  />
                  <span
                    title={t('behindN', { n: g.warn })}
                    style={{
                      flexGrow: g.warn,
                      flexBasis: 0,
                      background: 'var(--warn)',
                      borderRadius: 3,
                    }}
                  />
                  <span
                    title={t('pendingN', { n: g.pending })}
                    style={{
                      flexGrow: g.pending,
                      flexBasis: 0,
                      background: 'var(--ink-3)',
                      borderRadius: 3,
                    }}
                  />
                  <span
                    title={t('problemN', { n: g.bad })}
                    style={{
                      flexGrow: g.bad,
                      flexBasis: 0,
                      background: 'var(--bad)',
                      borderRadius: 3,
                    }}
                  />
                </div>
                <span
                  className="ad-num"
                  style={{ fontSize: 12, color: 'var(--ink-2)', textAlign: 'right' }}
                  title={t('registeredPending', { registered: g.members, pending: g.pending })}
                >
                  {g.good} · {g.warn} · {g.pending} · {g.bad}
                </span>
              </div>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>
            {t('totals', {
              good: o.healthTotals.good,
              warn: o.healthTotals.warn,
              pending: o.stats.pendingStudents,
              bad: o.healthTotals.bad,
            })}
          </span>
        </Card>

        <Card desktop title={t('norms8')}>
          <div
            style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--ink-2)', marginTop: -8 }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--chart-1)' }}
              />
              {t('reading')}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--chart-2)' }}
              />
              {t('listening')}
            </span>
          </div>
          <HistoryChart history={o.history} />
          <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>{t('normShare')}</span>
        </Card>
      </div>

      <div className={`ad-grid ${o.latestReports ? 'ad-grid-feed' : 'ad-grid-2'}`}>
        <div className="ad-col">
          <ListGroup desktop header={t('top3')} footer={t('topFooter')}>
            {o.topReaders.length === 0 ? (
              <div className="tr-cell tr-cell-static">
                <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{t('noReading')}</span>
              </div>
            ) : null}
            {o.topReaders.map((x, i) => (
              <Cell
                key={x.id}
                to={`/students/${x.id}`}
                tile={String(i + 1)}
                tileTone={i === 0 ? 'solid' : i === 1 ? 'brand' : 'neutral'}
                title={x.name}
                subtitle={`${groupsOf(x)} · ${topDetail(x)}`}
                trailing={x.week ? <WeekPills week={x.week} /> : <span>{pages(x.pages)}</span>}
              />
            ))}
            {o.topReaders.length > 0 ? (
              <div className="tr-cell tr-cell-static">
                <Button variant={copied ? 'good' : 'tonal'} size="sm" icon="copy" onClick={copyTop}>
                  {copied ? t('copied') : t('copyForGroup')}
                </Button>
              </div>
            ) : null}
          </ListGroup>

          <ListGroup desktop header={t('attention')}>
            {o.attention.length === 0 ? (
              <div className="tr-cell tr-cell-static">
                <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{t('allActive')}</span>
              </div>
            ) : null}
            {o.attention.map((s) => (
              <Cell
                key={s.id}
                to={`/students/${s.id}`}
                avatar={s.name}
                avatarTone={HEALTH_TONE[s.health]}
                title={s.name}
                subtitle={`${groupsOf(s)} · ${s.noReportsForWeeks ? `${t('weeksNoReports', { n: s.noReportsForWeeks })} · ` : ''}${silence(s.silentDays, s.dmBlocked)}`}
                norms={`${s.week.reading}/${s.week.readingNorm} ${s.week.listening}/${s.week.listeningNorm}`}
                normIcons
                health={s.health}
                chevron
              />
            ))}
          </ListGroup>
        </div>

        {o.latestReports ? (
          <ListGroup desktop header={t('latest')} footer={t('latestMeta')}>
            {o.latestReports.length === 0 ? (
              <div className="tr-cell tr-cell-static">
                <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{t('latestEmpty')}</span>
              </div>
            ) : null}
            {o.latestReports.map((x) => (
              <Cell
                key={x.id}
                onClick={() => setOpen({ id: x.id, student: x.student })}
                avatar={x.student?.name ?? t('anonymous')}
                avatarTone={x.student ? HEALTH_TONE[x.student.health] : 'neutral'}
                title={
                  <>
                    {x.student?.name ?? t('anonymous')}
                    <span style={{ color: 'var(--ink-2)', fontWeight: 400 }}>
                      {' · '}
                      {x.sourceTitle ?? (x.type === 'READING' ? t('book') : t('podcast'))}
                    </span>
                  </>
                }
                subtitle={`${fmtRelative(x.createdAt)} · ${reportMeta(x)}`}
                trailing={<WeekPills week={x.week} />}
              />
            ))}
          </ListGroup>
        ) : null}
      </div>
      {open ? (
        <ReportDialog id={open.id} student={open.student} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}

/** "22–28" — day numbers of a Monday-based week for the chart axis. */
function weekDays(weekStart: string): string {
  const start = new Date(`${weekStart}T12:00:00`);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  return `${start.getDate()}–${end.getDate()}`;
}

function HistoryChart({ history }: { history: Overview['history'] }) {
  const t = useT(overviewDict);
  const W = 560;
  const left = 36;
  const slot = (W - 10 - left) / Math.max(history.length, 1);
  const y = (v: number) => 190 - v * 180;
  return (
    <svg width="100%" viewBox={`0 0 ${W} 210`} height={150} role="img" aria-label={t('chartAria')}>
      <g stroke="var(--line)" strokeWidth={1}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <line
            key={v}
            x1={left}
            y1={y(v)}
            x2={W - 10}
            y2={y(v)}
            stroke={v === 0 ? 'var(--line-strong)' : undefined}
          />
        ))}
      </g>
      <g fill="var(--ink-3)" fontSize={10} fontFamily="Onest, sans-serif" textAnchor="end">
        {[1, 0.75, 0.5, 0.25, 0].map((v) => (
          <text key={v} x={left - 6} y={y(v) + 4}>
            {v === 1 ? '100%' : Math.round(v * 100)}
          </text>
        ))}
      </g>
      {history.map((w, i) => {
        const xc = left + slot * i + slot / 2;
        const label = weekDays(w.weekStart);
        return (
          <g key={w.weekStart}>
            <rect
              x={xc - 23}
              y={y(w.reading)}
              width={22}
              height={190 - y(w.reading)}
              rx={3}
              fill="var(--chart-1)"
            >
              <title>
                {t('chartReading', { week: fmtWeek(w.weekStart), pct: pct(w.reading) })}
              </title>
            </rect>
            <rect
              x={xc + 1}
              y={y(w.listening)}
              width={22}
              height={190 - y(w.listening)}
              rx={3}
              fill="var(--chart-2)"
            >
              <title>
                {t('chartListening', { week: fmtWeek(w.weekStart), pct: pct(w.listening) })}
              </title>
            </rect>
            <text
              x={xc}
              y={206}
              textAnchor="middle"
              fontSize={10}
              fill="var(--ink-3)"
              fontFamily="Onest, sans-serif"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
