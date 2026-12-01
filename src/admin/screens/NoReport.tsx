import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { noReportDict } from '../../i18n/admin/noReport';
import { useT } from '../../i18n/t';
import { Badge, Button, Callout, Chip, NormCell } from '../../ui/components';
import type { NoReportRow } from '../api';
import { fmtDay, fmtWeek, groupsOf } from '../format';
import { Empty, ErrorBox, errorText, Loading, Shell } from '../Shell';
import { useAdminApi } from '../session';

const COLS = 'minmax(0, 1.3fr) minmax(0, 1fr) 90px 90px minmax(0, 1.4fr) 220px';

/**
 * ТЗ v3 §4 — the "No report" flag is one table a week, not cards: who did not meet the norm
 * (reading x/3, listening y/3) and the presentations given for it, so the turn in a weak group
 * goes round. Last week is final from Monday; the running week lists who is already behind.
 */
export function NoReportScreen() {
  const t = useT(noReportDict);
  const api = useAdminApi();
  const qc = useQueryClient();
  const [week, setWeek] = useState<'this' | 'last'>('last');
  const [date, setDate] = useState('');
  const q = useQuery({ queryKey: ['no-report', week], queryFn: () => api.noReport.table(week) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['no-report'] });
  const mark = useMutation({
    mutationFn: (v: { studentId: string; action: 'assign' | 'done' }) =>
      api.noReport.mark(v.studentId, v.action, date || undefined, q.data?.weekStart),
    onSuccess: refresh,
  });
  const unmark = useMutation({
    mutationFn: (id: string) => api.noReport.unmark(id),
    onSuccess: refresh,
  });
  const d = q.data;
  const busy = mark.isPending || unmark.isPending;

  return (
    <Shell>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flexGrow: 1 }}>
          <h1 className="ad-h2">{t('title')}</h1>
          <span className="ad-sub">{t('subtitle')}</span>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <span className="ad-sub">{t('markDate')}</span>
          <input
            type="date"
            className="tr-input"
            style={{ width: 160, height: 34 }}
            value={date || d?.today || ''}
            max={d?.today}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          <Chip selected={week === 'last'} onClick={() => setWeek('last')}>
            {t('lastWeek')}
          </Chip>
          <Chip selected={week === 'this'} onClick={() => setWeek('this')}>
            {t('thisWeek')}
          </Chip>
        </div>
      </div>

      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} retry={() => q.refetch()} /> : null}
      {mark.error ? <Callout tone="bad">{errorText(mark.error)}</Callout> : null}
      {unmark.error ? <Callout tone="bad">{errorText(unmark.error)}</Callout> : null}

      {d ? (
        <>
          <span className="ad-sub">
            {d.final
              ? t('finalNote', { week: fmtWeek(d.weekStart), n: d.rows.length, total: d.students })
              : d.windows.closed === 0
                ? t('nothingYet')
                : t('runningNote', {
                    week: fmtWeek(d.weekStart),
                    closed: d.windows.closed,
                    windows: d.windows.total,
                    n: d.rows.length,
                    total: d.students,
                  })}
          </span>
          {d.rows.length === 0 ? (
            d.final || d.windows.closed > 0 ? (
              <Empty>{t('empty')}</Empty>
            ) : null
          ) : (
            <div className="tr-card tr-card-desktop" style={{ padding: 0, overflow: 'hidden' }}>
              <div
                className="ad-row ad-sub"
                style={{
                  display: 'grid',
                  gridTemplateColumns: COLS,
                  gap: 12,
                  padding: '10px 16px',
                  fontSize: 12,
                }}
              >
                <span>{t('colStudent')}</span>
                <span>{t('colGroup')}</span>
                <span>{t('colReading')}</span>
                <span>{t('colListening')}</span>
                <span>{t('colPresentation')}</span>
                <span />
              </div>
              {d.rows.map((row) => (
                <Row
                  key={row.student.id}
                  row={row}
                  norm={d.norm}
                  busy={busy}
                  onMark={(action) => mark.mutate({ studentId: row.student.id, action })}
                  onUnmark={(id) => unmark.mutate(id)}
                />
              ))}
            </div>
          )}
        </>
      ) : null}
    </Shell>
  );
}

function Row({
  row,
  norm,
  busy,
  onMark,
  onUnmark,
}: {
  row: NoReportRow;
  norm: { reading: number; listening: number };
  busy: boolean;
  onMark: (action: 'assign' | 'done') => void;
  onUnmark: (id: string) => void;
}) {
  const t = useT(noReportDict);
  const p = row.presentation;
  return (
    <div
      className="ad-row"
      style={{
        display: 'grid',
        gridTemplateColumns: COLS,
        gap: 12,
        padding: '10px 16px',
        alignItems: 'center',
        fontSize: 14,
        borderTop: '1px solid var(--line)',
      }}
    >
      <Link to={`/students/${row.student.id}`} style={{ fontWeight: 600, color: 'var(--ink)' }}>
        {row.student.name}
      </Link>
      <span className="ad-sub">{groupsOf(row.student)}</span>
      <NormCell value={row.reading} max={norm.reading} icon="book" />
      <NormCell value={row.listening} max={norm.listening} icon="headphones" />
      <span
        style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}
      >
        {p.assigned ? (
          <Badge tone="cards">
            {t('assignedOn', { date: p.assigned.assignedOn ? fmtDay(p.assigned.assignedOn) : '—' })}
          </Badge>
        ) : null}
        {p.lastDone ? (
          <span>
            {t('lastDone', { date: fmtDay(p.lastDone.doneOn) })}
            {p.doneCount > 1 ? ` · ${t('doneTotal', { n: p.doneCount })}` : ''}
          </span>
        ) : p.assigned ? null : (
          <span className="ad-sub">{t('never')}</span>
        )}
      </span>
      <span style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
        {p.assigned ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            aria-label={t('undo')}
            onClick={() => p.assigned && onUnmark(p.assigned.id)}
          >
            ×
          </Button>
        ) : (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => onMark('assign')}>
            {t('assign')}
          </Button>
        )}
        <Button variant="dark" size="sm" disabled={busy} onClick={() => onMark('done')}>
          {t('done')}
        </Button>
      </span>
    </div>
  );
}
