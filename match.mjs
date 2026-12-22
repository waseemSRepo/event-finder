// Keyword matching between the user's problem and each event's topics and audience.
// Pure functions only: no DOM, no fetch, no clock. Used by app.js and by test/match.test.mjs.
// An event qualifies only if it scores at or above MIN_SCORE. Otherwise we show none.
export const MIN_SCORE = 2;
export const MAX_PICKS = 5;
export const MAX_NEAR_MISSES = 3;

const STOP = new Set("i a an the and or to of for in on with who want meet help can my me am is are at be".split(" "));

export const words = (s) =>
  (String(s ?? "").toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));

export function score(problemWords, e) {
  const audienceText = Array.isArray(e.audience) ? e.audience.map((c) => c.claim).join(" ") : "";
  const hay = new Set(words([e.title, e.summary, ...(e.topics ?? []), audienceText].join(" ")));
  const hits = [...new Set(problemWords)].filter((w) => hay.has(w));
  return { hits, score: hits.length };
}

// What a near miss lacked, e.g. "matched 1 of 2 needed keywords: founders".
export function explainMiss(hits, min = MIN_SCORE) {
  const base = `matched ${hits.length} of ${min} needed keyword${min === 1 ? "" : "s"}`;
  return hits.length ? `${base}: ${hits.join(", ")}` : base;
}

// Returns { picks, nearMisses }. nearMisses is only filled when no event qualifies:
// the closest upcoming events below the threshold (highest score first, then soonest).
export function findEvents(events, problem, now) {
  const pw = words(problem);
  const scored = events
    .filter((e) => Date.parse(e.start) >= now)
    .map((e) => ({ e, ...score(pw, e) }));
  const byScoreThenSoonest = (a, b) => b.score - a.score || Date.parse(a.e.start) - Date.parse(b.e.start);
  const picks = scored
    .filter((r) => r.score >= MIN_SCORE)
    .sort(byScoreThenSoonest)
    .slice(0, MAX_PICKS);
  const nearMisses = picks.length
    ? []
    : scored
        .sort(byScoreThenSoonest)
        .slice(0, MAX_NEAR_MISSES)
        .map((r) => ({ ...r, lacked: explainMiss(r.hits) }));
  return { words: [...new Set(pw)], picks, nearMisses };
}
