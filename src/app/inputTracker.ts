import { useCallback, useRef, useState } from 'react';
import type { ClipboardEvent, DragEvent } from 'react';

/**
 * How a report was typed (decision 01.12.2026, the "soft" tracker). Counters only — never the
 * keys or the text. Mirrors `InputStats` of the backend (`domain/reports/input-stats.ts`).
 */
export interface InputStats {
  /** Active typing time, ms: gaps longer than half a minute are not counted. */
  typingMs: number;
  /** Characters typed key by key. */
  typedChars: number;
  /** Characters that arrived by paste or drop. */
  pastedChars: number;
  pastes: number;
  /** Characters of one-shot insertions that were not paste events (keyboard clipboard, dictation). */
  chunkChars: number;
  maxChunk: number;
  deletions: number;
  /** Times the student came back to the field. */
  sessions: number;
  /** Pastes and chunks refused while the ban was on. */
  blocked: number;
}

export const EMPTY_INPUT: InputStats = {
  typingMs: 0,
  typedChars: 0,
  pastedChars: 0,
  pastes: 0,
  chunkChars: 0,
  maxChunk: 0,
  deletions: 0,
  sessions: 0,
  blocked: 0,
};

/** A pause longer than this is thinking or a break, not typing. */
const IDLE_MS = 30_000;

export interface TrackerOptions {
  /** Refuse pastes and big one-shot insertions (the owner's switch; off = only record). */
  blockPaste: boolean;
  /** A single insertion of at least this many characters that is not a paste is a "chunk". */
  chunkChars: number;
}

/**
 * Tracks a controlled text field. `change(next)` returns the value to keep: `next`, or the
 * previous one when the insertion was refused. Works from the value itself, so it does not
 * depend on how a keyboard reports a paste — the clipboard chip of a phone keyboard and
 * dictation arrive as ordinary input of many characters at once.
 */
export function useInputTracker(opts: TrackerOptions) {
  const stats = useRef<InputStats>({ ...EMPTY_INPUT });
  const value = useRef('');
  const lastAt = useRef<number | null>(null);
  const pasting = useRef<number | null>(null);
  /** Bumps on every refusal so the screen can show the "type it here" note. */
  const [refused, setRefused] = useState(0);

  const tick = (): void => {
    const now = Date.now();
    if (lastAt.current !== null) {
      const gap = now - lastAt.current;
      if (gap > 0 && gap <= IDLE_MS) stats.current.typingMs += gap;
    }
    lastAt.current = now;
  };

  const change = useCallback(
    (next: string): string => {
      const prev = value.current;
      const diff = next.length - prev.length;
      const pasted = pasting.current;
      pasting.current = null;
      const s = stats.current;
      if (pasted !== null) {
        // A paste event came just before this change: its text is what was inserted.
        s.pastes += 1;
        s.pastedChars += Math.max(pasted, diff, 0);
        s.maxChunk = Math.max(s.maxChunk, pasted, diff);
      } else if (diff >= opts.chunkChars) {
        if (opts.blockPaste) {
          s.blocked += 1;
          setRefused((n) => n + 1);
          return prev;
        }
        s.chunkChars += diff;
        s.maxChunk = Math.max(s.maxChunk, diff);
      } else if (diff > 0) {
        s.typedChars += diff;
        s.maxChunk = Math.max(s.maxChunk, diff);
      } else if (diff < 0) {
        s.deletions += 1;
      }
      tick();
      value.current = next;
      return next;
    },
    [opts.blockPaste, opts.chunkChars],
  );

  const onPaste = useCallback(
    (e: ClipboardEvent<HTMLTextAreaElement>): void => {
      const length = e.clipboardData?.getData('text').length ?? 0;
      if (opts.blockPaste) {
        e.preventDefault();
        stats.current.blocked += 1;
        setRefused((n) => n + 1);
        return;
      }
      pasting.current = length;
    },
    [opts.blockPaste],
  );

  const onDrop = useCallback(
    (e: DragEvent<HTMLTextAreaElement>): void => {
      const length = e.dataTransfer?.getData('text').length ?? 0;
      if (opts.blockPaste) {
        e.preventDefault();
        stats.current.blocked += 1;
        setRefused((n) => n + 1);
        return;
      }
      pasting.current = length;
    },
    [opts.blockPaste],
  );

  /** The field got the focus: a new sitting, and the clock does not count the time away. */
  const onFocus = useCallback((): void => {
    stats.current.sessions += 1;
    lastAt.current = null;
  }, []);

  /** Start from a saved draft: its text is not an insertion, its counters go on. */
  const restore = useCallback((text: string, saved?: InputStats | null): void => {
    value.current = text;
    stats.current = { ...EMPTY_INPUT, ...(saved ?? {}) };
    lastAt.current = null;
    pasting.current = null;
  }, []);

  const snapshot = useCallback((): InputStats => ({ ...stats.current }), []);

  return { change, onPaste, onDrop, onFocus, restore, snapshot, refused };
}

const KEY = 'tr-report-draft:';

interface SavedDraft {
  text: string;
  input: InputStats;
  savedAt: number;
}

/** A text typed without pasting must not be lost to a closed app: kept on the phone for 3 days. */
export const reportDraft = {
  load(type: string): SavedDraft | null {
    try {
      const raw = localStorage.getItem(KEY + type);
      if (!raw) return null;
      const d = JSON.parse(raw) as SavedDraft;
      if (typeof d.text !== 'string' || Date.now() - d.savedAt > 3 * 86_400_000) return null;
      return d;
    } catch {
      return null;
    }
  },
  save(type: string, text: string, input: InputStats): void {
    try {
      if (text.trim())
        localStorage.setItem(KEY + type, JSON.stringify({ text, input, savedAt: Date.now() }));
      else localStorage.removeItem(KEY + type);
    } catch {
      /* private mode, a full storage: the form works without the draft */
    }
  },
  clear(type: string): void {
    try {
      localStorage.removeItem(KEY + type);
    } catch {
      /* nothing to clear */
    }
  },
};
