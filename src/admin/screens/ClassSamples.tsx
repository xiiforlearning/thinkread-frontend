import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { flagsDict } from '../../i18n/admin/flags';
import { samplesDict } from '../../i18n/admin/samples';
import { tr, useT } from '../../i18n/t';
import { Badge, Button, Callout, Card } from '../../ui/components';
import type { ClassSample, SampleNeed } from '../api';
import { fmtDay, groupsOf } from '../format';
import { Empty, ErrorBox, errorText, Loading, Shell } from '../Shell';
import { useAdminApi } from '../session';

type FlagsKey = keyof typeof flagsDict.ru;

/** "articles, tenses" — the error categories in the words of the flag card. */
export function categoryList(cats: string[]): string {
  return cats
    .map((c) => {
      const key = `cat_${c}` as FlagsKey;
      return key in flagsDict.ru ? tr(flagsDict, key) : c.toLowerCase();
    })
    .join(', ');
}

function one(x: number): string {
  return String(Math.round(x * 10) / 10);
}

/** One saved sample: the day, what it measured to, the text folded. */
function SampleRow({
  sample,
  main,
  busy,
  onMeasure,
  onRemove,
}: {
  sample: ClassSample;
  main: boolean;
  busy: boolean;
  onMeasure: () => void;
  onRemove: () => void;
}) {
  const t = useT(samplesDict);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '10px 0',
        borderTop: '1px solid var(--line)',
      }}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 14 }}>{fmtDay(sample.writtenOn)}</strong>
        {main && !sample.expired ? <Badge tone="good">{t('main')}</Badge> : null}
        {sample.expired ? <Badge tone="warn">{t('expired')}</Badge> : null}
        {!sample.measured ? <Badge tone="neutral">{t('notMeasured')}</Badge> : null}
        {sample.note ? <span className="ad-sub">{sample.note}</span> : null}
        <span style={{ flexGrow: 1 }} />
        {!sample.measured ? (
          <Button variant="secondary" size="sm" icon="refresh" disabled={busy} onClick={onMeasure}>
            {t('measure')}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            if (window.confirm(t('removeAsk'))) onRemove();
          }}
        >
          {t('remove')}
        </Button>
      </div>
      {sample.measured && sample.words !== null && sample.errorsPer100 !== null ? (
        <span style={{ fontSize: 13 }}>
          {t('stats', { words: sample.words, errors: one(sample.errorsPer100) })}
          {sample.typical.length > 0
            ? ` · ${t('typical', { list: categoryList(sample.typical) })}`
            : ''}
        </span>
      ) : (
        <span className="ad-sub">{t('tooShort')}</span>
      )}
      <details>
        <summary style={{ fontSize: 13, cursor: 'pointer' }}>{t('showText')}</summary>
        <p className="ad-box" style={{ whiteSpace: 'pre-wrap' }}>
          {sample.text}
        </p>
      </details>
    </div>
  );
}

/**
 * ТЗ v3 §3.7 — the class sample on the student's page: a text written in front of the teacher,
 * typed in as it is. The newest measured one is what the reports are compared with.
 */
export function ClassSampleCard({ id }: { id: string }) {
  const t = useT(samplesDict);
  const api = useAdminApi();
  const qc = useQueryClient();
  const today = new Date().toLocaleDateString('en-CA');
  const [text, setText] = useState('');
  const [writtenOn, setWrittenOn] = useState('');
  const [note, setNote] = useState('');
  const q = useQuery({ queryKey: ['samples', id], queryFn: () => api.samples.list(id) });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['samples'] });
    void qc.invalidateQueries({ queryKey: ['flags'] });
  };
  const add = useMutation({
    mutationFn: () =>
      api.samples.add(id, {
        text: text.trim(),
        writtenOn: writtenOn || undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      setText('');
      setNote('');
      refresh();
    },
  });
  const measure = useMutation({
    mutationFn: (sampleId: string) => api.samples.measure(sampleId),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (sampleId: string) => api.samples.remove(sampleId),
    onSuccess: refresh,
  });
  const busy = add.isPending || measure.isPending || remove.isPending;
  const list = q.data ?? [];
  const mainId = list.find((s) => s.measured)?.id;
  const error = add.error ?? measure.error ?? remove.error;

  return (
    <div id="class-sample">
      <Card desktop title={t('title')} meta={t('meta')}>
        <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>
          {t('intro')} {t('task')}
        </span>
        <textarea
          className="tr-textarea"
          rows={5}
          placeholder={t('placeholder')}
          value={text}
          maxLength={6000}
          onChange={(e) => setText(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span className="ad-sub">{t('writtenOn')}</span>
            <input
              type="date"
              className="tr-input"
              style={{ width: 160, height: 34 }}
              value={writtenOn || today}
              max={today}
              onChange={(e) => setWrittenOn(e.target.value)}
            />
          </label>
          <input
            className="tr-input"
            style={{ flexGrow: 1, minWidth: 180, height: 34 }}
            placeholder={t('notePlaceholder')}
            aria-label={t('note')}
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            variant="dark"
            size="sm"
            icon="check"
            disabled={busy || text.trim().length === 0}
            loading={add.isPending}
            onClick={() => add.mutate()}
          >
            {add.isPending ? t('saving') : t('save')}
          </Button>
        </div>
        {error ? <Callout tone="bad">{errorText(error)}</Callout> : null}
        {q.isLoading ? <Loading /> : null}
        {q.error ? <ErrorBox error={q.error} retry={() => q.refetch()} /> : null}
        {q.data && list.length === 0 ? <span className="ad-sub">{t('none')}</span> : null}
        {list.map((s) => (
          <SampleRow
            key={s.id}
            sample={s}
            main={s.id === mainId}
            busy={busy}
            onMeasure={() => measure.mutate(s.id)}
            onRemove={() => remove.mutate(s.id)}
          />
        ))}
      </Card>
    </div>
  );
}

const COLS = 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1.8fr) minmax(0, 1fr) 110px';

const NEED_TONE: Record<SampleNeed, 'bad' | 'warn' | 'neutral'> = {
  CONFIRMED: 'bad',
  ALWAYS_CLEAN: 'warn',
  EXPIRED: 'neutral',
  FEW_REPORTS: 'neutral',
};

/**
 * Who should write a class sample first: typing sixty texts is hours of work, so the list
 * starts with the students for whom the reports alone give no reliable norm.
 */
export function SamplesScreen() {
  const t = useT(samplesDict);
  const api = useAdminApi();
  const q = useQuery({ queryKey: ['samples', 'needed'], queryFn: () => api.samples.needed() });
  const d = q.data;
  return (
    <Shell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h1 className="ad-h2">{t('neededTitle')}</h1>
        <span className="ad-sub">{t('neededSubtitle')}</span>
      </div>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorBox error={q.error} retry={() => q.refetch()} /> : null}
      {d ? (
        <>
          <span className="ad-sub">
            {t('neededNote', { n: d.rows.length, total: d.students })} {t('task')}
          </span>
          {d.rows.length === 0 ? (
            <Empty>{t('neededEmpty')}</Empty>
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
                <span>{t('colWhy')}</span>
                <span>{t('colSample')}</span>
                <span />
              </div>
              {d.rows.map((row) => (
                <div
                  key={row.student.id}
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
                  <Link
                    to={`/students/${row.student.id}`}
                    style={{ fontWeight: 600, color: 'var(--ink)' }}
                  >
                    {row.student.name}
                  </Link>
                  <span className="ad-sub">{groupsOf(row.student)}</span>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Badge tone={NEED_TONE[row.need]}>{t(`need_${row.need}`)}</Badge>
                    <span className="ad-sub">{t(`why_${row.need}`)}</span>
                  </span>
                  <span className="ad-sub">
                    {row.sample ? fmtDay(row.sample.writtenOn) : t('noSample')}
                  </span>
                  <span style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button variant="secondary" size="sm" to={`/students/${row.student.id}`}>
                      {t('add')}
                    </Button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}
    </Shell>
  );
}
