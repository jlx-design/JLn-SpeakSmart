/** Objective speech measurements computed from the transcript (no AI judgement). */
export type SpeechMetrics = {
  word_count: number;
  duration_seconds: number | null;
  words_per_minute: number | null;
  filler_count: number;
  fillers_per_minute: number | null;
  filler_breakdown: Record<string, number>;
  long_pauses: number | null; // gaps of 2.5 s or more between segments
  longest_pause_seconds: number | null;
  timestamps_available: boolean;
};

// Only unambiguous fillers. "like" and "so" are not counted because they are often used correctly.
const FILLERS: [string, RegExp][] = [
  ["um", /\b(u+m+|e+r+m+)\b/gi],
  ["uh", /\b(u+h+|e+r+|a+h+)\b/gi],
  ["you know", /\byou know\b(?=[,.\s]*(?:,|\.|\bi\b|\bthe\b|\bwe\b|\bit\b|\bso\b|$))/gi],
  ["I mean", /\bi mean\b(?=,)/gi],
  ["sort of / kind of", /\b(sort of|kind of)\b(?=,)/gi],
  ["basically", /\bbasically\b/gi],
  ["hmm", /\bh+m+\b/gi],
];

export function computeMetrics(text: string, durationSeconds: number | null, segments: { start: number; end: number }[] | null): SpeechMetrics {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const breakdown: Record<string, number> = {};
  let fillers = 0;
  for (const [label, re] of FILLERS) {
    const n = text.match(re)?.length ?? 0;
    if (n) breakdown[label] = n;
    fillers += n;
  }
  let longPauses: number | null = null;
  let longest: number | null = null;
  if (segments && segments.length > 1) {
    longPauses = 0;
    longest = 0;
    for (let i = 1; i < segments.length; i++) {
      const gap = segments[i].start - segments[i - 1].end;
      if (gap >= 2.5) longPauses++;
      if (gap > longest) longest = gap;
    }
    longest = Math.round(longest * 10) / 10;
  }
  const minutes = durationSeconds && durationSeconds > 5 ? durationSeconds / 60 : null;
  return {
    word_count: words,
    duration_seconds: durationSeconds ? Math.round(durationSeconds) : null,
    words_per_minute: minutes ? Math.round(words / minutes) : null,
    filler_count: fillers,
    fillers_per_minute: minutes ? Math.round((fillers / minutes) * 10) / 10 : null,
    filler_breakdown: breakdown,
    long_pauses: longPauses,
    longest_pause_seconds: longest,
    timestamps_available: Boolean(segments && segments.length),
  };
}

/** Combines per-answer metrics into one set for a whole session. */
export function combineMetrics(list: SpeechMetrics[]): SpeechMetrics {
  if (list.length === 1) return list[0];
  const sum = (f: (m: SpeechMetrics) => number | null) => list.reduce((a, m) => a + (f(m) ?? 0), 0);
  const words = sum((m) => m.word_count);
  const duration = list.every((m) => m.duration_seconds) ? sum((m) => m.duration_seconds) : null;
  const fillers = sum((m) => m.filler_count);
  const breakdown: Record<string, number> = {};
  for (const m of list) for (const [k, v] of Object.entries(m.filler_breakdown)) breakdown[k] = (breakdown[k] ?? 0) + v;
  const ts = list.every((m) => m.timestamps_available);
  const minutes = duration && duration > 5 ? duration / 60 : null;
  return {
    word_count: words,
    duration_seconds: duration,
    words_per_minute: minutes ? Math.round(words / minutes) : null,
    filler_count: fillers,
    fillers_per_minute: minutes ? Math.round((fillers / minutes) * 10) / 10 : null,
    filler_breakdown: breakdown,
    long_pauses: ts ? sum((m) => m.long_pauses) : null,
    longest_pause_seconds: ts ? Math.max(...list.map((m) => m.longest_pause_seconds ?? 0)) : null,
    timestamps_available: ts,
  };
}
