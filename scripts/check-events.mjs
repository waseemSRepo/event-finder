// Validates data/events.json. Runs on every PR and before every deploy.
// Rule: claims about who attends must carry a source URL and a checked date,
// or the audience must be exactly "unknown".
import { readFileSync } from "node:fs";

const file = process.argv[2] ?? "data/events.json";
const events = JSON.parse(readFileSync(file, "utf8"));
const errors = [];
const isUrl = (s) => typeof s === "string" && /^https?:\/\/\S+$/.test(s);
const isDate = (s) => typeof s === "string" && !Number.isNaN(Date.parse(s));

if (!Array.isArray(events)) errors.push("events.json must be an array");

const ids = new Set();
for (const [i, e] of (Array.isArray(events) ? events : []).entries()) {
  const at = `event[${i}] ${e?.id ?? "(no id)"}`;
  for (const k of ["id", "title", "url", "start", "city", "summary"]) {
    if (!e?.[k]) errors.push(`${at}: missing "${k}"`);
  }
  if (ids.has(e.id)) errors.push(`${at}: duplicate id`);
  ids.add(e.id);
  if (e.url && !isUrl(e.url)) errors.push(`${at}: url is not a URL`);
  if (e.start && !isDate(e.start)) errors.push(`${at}: start is not a date`);
  if (!Array.isArray(e.topics) || e.topics.length === 0)
    errors.push(`${at}: topics must be a non-empty array`);

  const a = e.audience;
  if (a === "unknown") continue;
  if (!Array.isArray(a) || a.length === 0) {
    errors.push(`${at}: audience must be "unknown" or a non-empty array of claims`);
    continue;
  }
  for (const [j, c] of a.entries()) {
    if (!c?.claim) errors.push(`${at}: audience[${j}] missing "claim"`);
    if (!isUrl(c?.source)) errors.push(`${at}: audience[${j}] "${c?.claim}" has no source URL`);
    if (!isDate(c?.checked)) errors.push(`${at}: audience[${j}] "${c?.claim}" has no checked date`);
  }
}

if (errors.length) {
  console.error(`check-events: ${errors.length} problem(s)\n- ` + errors.join("\n- "));
  process.exit(1);
}
console.log(`check-events: ${events.length} event(s) OK`);
