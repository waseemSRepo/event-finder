// Tests for scripts/check-events.mjs. Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-events.mjs", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "check-events-"));
let n = 0;

function check(events) {
  const file = join(dir, `events-${n++}.json`);
  writeFileSync(file, JSON.stringify(events));
  const r = spawnSync(process.execPath, [script, file], { encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr };
}

const event = (overrides = {}) => ({
  id: "test-event-2027-01-01",
  title: "Test Event",
  url: "https://example.com/event",
  start: "2027-01-01T18:00:00+02:00",
  city: "Tel Aviv",
  summary: "A test event.",
  topics: ["testing"],
  audience: [
    {
      claim: "Mostly founders",
      source: "https://example.com/event",
      checked: "2026-12-22",
    },
  ],
  ...overrides,
});

test("a valid event passes", () => {
  const r = check([event()]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /1 event\(s\) OK/);
});

test("an audience claim with no source fails", () => {
  const r = check([event({ audience: [{ claim: "Mostly founders", checked: "2026-12-22" }] })]);
  assert.equal(r.code, 1);
  assert.match(r.out, /"Mostly founders" has no source URL/);
});

test("an audience claim with no checked date fails", () => {
  const r = check([
    event({ audience: [{ claim: "Mostly founders", source: "https://example.com/event" }] }),
  ]);
  assert.equal(r.code, 1);
  assert.match(r.out, /"Mostly founders" has no checked date/);
});

test('audience "unknown" passes', () => {
  const r = check([event({ audience: "unknown" })]);
  assert.equal(r.code, 0, r.out);
});

test("duplicate ids fail", () => {
  const r = check([event(), event()]);
  assert.equal(r.code, 1);
  assert.match(r.out, /duplicate id/);
});
