import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { flagsDict } from '../../i18n/admin/flags';
import { samplesDict } from '../../i18n/admin/samples';
import { useT } from '../../i18n/t';
import { Badge, Button, Callout, Card } from '../../ui/components';
import type { FlagDetail, FlagStatus, InputView, PossibleAiDetails } from '../api';
import { flagShort, flagStatusLabel, fmtDay, groupsOf, reportMeta, reportText } from '../format';
import { categoryList } from './ClassSamples';

type FlagsKey = keyof typeof flagsDict.ru;

/** "0,9" in Russian, "0.9" in English is the dashboard's business elsewhere; one decimal here. */
function num(x: number): string {
  return String(Math.round(x * 10) / 10);
}

/** The fragment with what is "not his" highlighted: yellow = above the level, violet = style. */
function Fragment({ fragment }: { fragment: NonNullable<PossibleAiDetails['fragment']> }) {
  const parts: ReactNode[] = [];
  let at = 0;
  fragment.marks.forEach((m, i) => {
    if (m.start < at || m.end > fragment.text.length) return;
    if (m.start > at) parts.push(fragment.text.slice(at, m.start));
    parts.push(
      <mark key={i} className={m.kind === 'level' ? 'ad-mark-level' : 'ad-mark-style'}>
        {fragment.text.slice(m.start, m.end)}
      </mark>,
    );
    at = m.end;
  });
  if (at < fragment.text.length) parts.push(fragment.text.slice(at));
  return <p className="ad-ai-frag">{parts}</p>;
}

/** One line about how the text was typed (the soft tracker); nothing when there are no counters. */
export function InputLine({ input }: { input: InputView | null | undefined }) {
  const t = useT(flagsDict);
  if (!input) return null;
  const minutes = Math.max(1, Math.round(input.typingMs / 60_000));
  const inserted = Math.round(input.insertedShare * 100);
  return (
    <span className="ad-ai-input">
      <strong>{t('inputTitle')}:</strong>{' '}
      {t('inputTyped', { chars: input.typedChars, min: minutes })}
      {' · '}
      {inserted > 0 ? (
        <span className={inserted >= 50 ? 'ad-ai-input-warn' : undefined}>
          {t('inputInserted', { pct: inserted })}
        </span>
      ) : (
        t('inputClean')
      )}
      {input.tooFast ? (
        <>
          {' · '}
          <span className="ad-ai-input-warn">{t('inputFast')}</span>
        </>
      ) : null}
    </span>
  );
}

/**
 * ТЗ v3 §3.6 — the Possible AI card: everything needed for the decision on the first screen
 * (who, how strong, why in one sentence, three numbers, the fragment, what to ask in class),
 * the rest folded. Every number comes counted from the server.
 */
export function PossibleAiCard({
  flag: f,
  busy,
  pending,
  error,
  onReview,
}: {
  flag: FlagDetail;
  busy: boolean;
  pending: 'CONFIRMED' | 'DISMISSED' | null;
  error: ReactNode;
  onReview: (status: 'CONFIRMED' | 'DISMISSED') => void;
}) {
  const t = useT(flagsDict);
  const ts = useT(samplesDict);
  const d = f.details.possibleAi;
  if (!d) return null;
  const open = f.status === 'NEW';
  const stateTone = (s: FlagStatus): 'bad' | 'good' | 'neutral' =>
    s === 'CONFIRMED' ? 'bad' : s === 'DISMISSED' ? 'neutral' : 'good';
  const high = d.groups.length >= 3;
  // A very clean report is a card by itself: "1 of 3" would read as a weak signal, it is not.
  const cleanAlone = d.trigger === 'clean' && d.groups.length < 2;
  // His reports have always been this clean: the card asks for one look in class, and
  // "false alarm" on it switches the check off for this student.
  const cleanProfile = d.trigger === 'clean-profile';
  // §3.7: errors in the class sample, none in the report — the strong signal.
  const sampleGap = d.trigger === 'sample';
  // What the report was compared with when the card was made; else the sample he has now.
  const sample = d.sample ?? (f.classSample?.measured ? f.classSample : null);
  const words = d.aboveLevel.slice(0, 5);
  const shifts = d.style.slice(0, 2);
  const label = (prefix: 'marker' | 'cat', id: string): string => {
    const key = `${prefix}_${id}` as FlagsKey;
    return key in flagsDict.ru ? t(key) : id.toLowerCase();
  };
  const ask = d.ask.map((w) => `«${w}»`).join(' и ');

  return (
    <>
      <div className="ad-ai-head">
        <Badge tone="code">{flagShort('POSSIBLE_AI')}</Badge>
        {f.student ? (
          <Link to={`/students/${f.student.id}`} className="ad-h2">
            {f.student.name}
          </Link>
        ) : null}
        {f.student ? <span className="ad-sub">{groupsOf(f.student)}</span> : null}
        <span className="ad-sub">{fmtDay(f.createdAt, { weekday: true })}</span>
        <span
          className={high ? 'ad-ai-score ad-ai-score-high' : 'ad-ai-score'}
          title={high ? t('highAttention') : undefined}
        >
          {sampleGap
            ? t('sampleGap')
            : cleanProfile
              ? t('cleanProfile')
              : cleanAlone
                ? t('cleanText')
                : t('score', { n: d.groups.length })}
        </span>
        {open ? null : <Badge tone={stateTone(f.status)}>{flagStatusLabel(f.status)}</Badge>}
        {open ? (
          <div className="ad-ai-head-actions">
            <Button
              variant="dark"
              size="md"
              icon="check"
              disabled={busy}
              loading={pending === 'CONFIRMED'}
              onClick={() => onReview('CONFIRMED')}
            >
              {t('confirmed')}
            </Button>
            <Button
              variant="secondary"
              size="md"
              disabled={busy}
              loading={pending === 'DISMISSED'}
              onClick={() => onReview('DISMISSED')}
            >
              {t('falseAlarm')}
            </Button>
          </div>
        ) : null}
      </div>
      {error}

      <Card desktop>
        <p className="ad-ai-reason">{f.reason}</p>

        <div className="ad-ai-tiles">
          <div className="ad-ai-tile">
            <span className="ad-ai-tile-label">{t('tileErrors')}</span>
            <span className="ad-ai-tile-value">
              {num(d.errors.now)}{' '}
              <small>
                {d.basis !== 'profile'
                  ? t('usuallyLevel', { n: num(d.errors.usual) })
                  : d.profileReports > 0
                    ? t('usually', { n: num(d.errors.usual), reports: d.profileReports })
                    : // A newcomer with a class sample: no reports of his own to compare with.
                      t('noReportsYet')}
                {cleanProfile && d.errors.level !== undefined
                  ? ` · ${t('usuallyLevel', { n: num(d.errors.level) })}`
                  : ''}
              </small>
            </span>
            {d.errors.typicalGone.length > 0 ? (
              <span className="ad-ai-tile-note">
                {t('typicalGone', {
                  list: d.errors.typicalGone.map((c) => label('cat', c)).join(', '),
                })}
              </span>
            ) : null}
          </div>
          <div className="ad-ai-tile">
            <span className="ad-ai-tile-label">{t('tileLevel')}</span>
            <span className="ad-ai-tile-value">{t('wordsCount', { n: d.aboveLevel.length })}</span>
            <span className="ad-ai-tile-note">
              {words.length > 0 ? words.join(' · ') : t('noneFound')}
            </span>
          </div>
          <div className="ad-ai-tile">
            <span className="ad-ai-tile-label">{t('tileStyle')}</span>
            <span className="ad-ai-tile-value">{t('shiftsCount', { n: d.style.length })}</span>
            <span className="ad-ai-tile-note">
              {shifts.length > 0
                ? shifts.map((s) => label('marker', s.id)).join(' · ')
                : t('noneFound')}
            </span>
          </div>
        </div>

        {d.fragment ? (
          <>
            <Fragment fragment={d.fragment} />
            <div
              className="ad-ai-legend"
              // Nothing is highlighted in a clean-text card: no legend to explain.
              style={d.fragment.marks.length === 0 ? { display: 'none' } : undefined}
            >
              <span>
                <mark className="ad-mark-level">word</mark> {t('legendLevel')}
              </span>
              <span>
                <mark className="ad-mark-style">word</mark> {t('legendStyle')}
              </span>
            </div>
          </>
        ) : null}

        <div className="ad-ai-ask">
          <strong>{t('askTitle')}</strong>
          {ask ? `${t('askWords', { words: ask })} ` : ''}
          {cleanProfile ? t('askWrite') : t('askRetell')}
        </div>

        {sample && sample.errorsPer100 != null ? (
          <div className="ad-ai-sample">
            <strong>{ts('compare')}:</strong>{' '}
            {ts('compareLine', {
              sample: num(sample.errorsPer100),
              date: fmtDay(sample.writtenOn),
              now: num(d.errors.now),
            })}{' '}
            {f.classSample && f.classSample.typical.length > 0
              ? ts('compareTypical', { list: categoryList(f.classSample.typical) })
              : ''}
            {!d.sample && f.classSample?.expired ? ` ${ts('compareOld')}` : ''}
          </div>
        ) : cleanProfile && f.student && open ? (
          <div>
            <Button variant="secondary" size="sm" icon="edit" to={`/students/${f.student.id}`}>
              {ts('addFromCard')}
            </Button>
          </div>
        ) : null}

        <InputLine input={f.input} />

        <div className="ad-ai-more">
          {f.report ? (
            <details>
              <summary>{t('wholeReport')}</summary>
              <p className="ad-box">{reportText(f.report)}</p>
            </details>
          ) : null}
          {f.classSample ? (
            <details>
              <summary>{ts('sampleText', { date: fmtDay(f.classSample.writtenOn) })}</summary>
              <p className="ad-box" style={{ whiteSpace: 'pre-wrap' }}>
                {f.classSample.text}
              </p>
            </details>
          ) : null}
          <details>
            <summary>{t('compareEarlier', { n: f.previousReports.length })}</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
              {f.previousReports.map((p) => (
                <div key={p.id} className="ad-box">
                  <span style={{ fontSize: 11, color: 'var(--ink-2)' }}>
                    {fmtDay(p.createdAt, { weekday: true })} · {reportMeta(p)}
                  </span>
                  {'\n'}
                  {reportText(p)}
                </div>
              ))}
            </div>
          </details>
          {d.errorQuotes.length > 0 ? (
            <details>
              <summary>{t('errorsFound', { n: d.errorQuotes.length })}</summary>
              <span style={{ whiteSpace: 'pre-line' }}>
                {d.errorQuotes.map((e) => `«${e}»`).join('\n')}
              </span>
            </details>
          ) : null}
        </div>
        <span className="ad-ai-radar">{t('radar')}</span>
      </Card>
      {open ? null : <Callout tone="info">{t('footer')}</Callout>}
    </>
  );
}
