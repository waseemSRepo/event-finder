import { test } from "node:test";
import assert from "node:assert/strict";
import { findEvents, explainMiss, score, words, MIN_SCORE } from "../match.mjs";

const NOW = Date.parse("2026-12-22T12:00:00+02:00");
const ev = (id, start, topics, extra = {}) => ({
  id,
  title: id,
  url: `https://example.com/${id}`,
  start,
  city: "Tel Aviv",
  summary: "",
  topics,
  audience: "unknown",
  ...extra,
});

const events = [
  ev("past", "2026-12-01T18:00:00+02:00", ["founders", "clients"]),
  ev("founders-late", "2027-02-01T18:00:00+02:00", ["founders"]),
  ev("founders-soon", "2027-01-05T18:00:00+02:00", ["founders"]),
  ev("design", "2027-01-03T18:00:00+02:00", ["design"]),
  ev("ai", "2027-01-04T18:00:00+02:00", ["ai"]),
];

test("words drops stop words and short tokens", () => {
  assert.deepEqual(words("I want to meet founders, an MVP"), ["founders", "mvp"]);
});

test("score counts distinct problem words found in the event", () => {
  assert.deepEqual(score(["founders", "founders", "mvp"], events[1]), { hits: ["founders"], score: 1 });
});

test("explainMiss says what was lacking", () => {
  assert.equal(explainMiss(["founders"], 2), "matched 1 of 2 needed keywords: founders");
  assert.equal(explainMiss([], 2), "matched 0 of 2 needed keywords");
});

test("no picks: up to 3 upcoming near misses, best score first then soonest", () => {
  const r = findEvents(events, "I want to meet founders who need clients", NOW);
  assert.equal(r.picks.length, 0);
  assert.deepEqual(r.nearMisses.map((m) => m.e.id), ["founders-soon", "founders-late", "design"]);
  assert.equal(r.nearMisses[0].lacked, "matched 1 of 2 needed keywords: founders");
  assert.ok(r.nearMisses.every((m) => m.score < MIN_SCORE));
  assert.ok(!r.nearMisses.some((m) => m.e.id === "past"));
});

test("when an event qualifies, no near misses are returned", () => {
  const withMatch = [...events, ev("match", "2027-01-10T18:00:00+02:00", ["founders", "clients"])];
  const r = findEvents(withMatch, "founders clients", NOW);
  assert.deepEqual(r.picks.map((p) => p.e.id), ["match"]);
  assert.deepEqual(r.nearMisses, []);
});

test("no upcoming events: no picks and no near misses", () => {
  const r = findEvents([events[0]], "founders clients", NOW);
  assert.deepEqual(r, { words: ["founders", "clients"], picks: [], nearMisses: [] });
});
