// Page wiring. Matching logic lives in match.mjs.
import { findEvents } from "./match.mjs";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const UNKNOWN_TIP = "The event page doesn't say who attends, so we matched on topic only.";

function render(e, hits) {
  const audience =
    e.audience === "unknown"
      ? `<p class="unknown">Audience: unknown. Matched on topic only.</p>`
      : `<ul class="audience">${e.audience
          .map((c) => `<li>${esc(c.claim)} (<a href="${esc(c.source)}">source</a>, checked ${esc(c.checked)})</li>`)
          .join("")}</ul>`;
  const badge =
    e.audience === "unknown"
      ? ` <span class="badge-unknown" tabindex="0" title="${UNKNOWN_TIP}" aria-label="Audience unknown: ${UNKNOWN_TIP}">Audience unknown</span>`
      : "";
  return `<article class="event">
    <h2><a href="${esc(e.url)}">${esc(e.title)}</a>${badge}</h2>
    <p class="meta">${esc(new Date(e.start).toLocaleString())} · ${esc(e.city)}</p>
    <p>${esc(e.summary)}</p>
    ${audience}
    <p class="why">Why: matches ${hits.map(esc).join(", ")}</p>
  </article>`;
}

function renderNearMiss(r) {
  return `<li class="near-miss">
    <a href="${esc(r.e.url)}">${esc(r.e.title)}</a>
    <span class="meta">${esc(new Date(r.e.start).toLocaleString())} · ${esc(r.e.city)}</span>
    <span class="why">Score ${r.score} · ${esc(r.lacked)}</span>
  </li>`;
}

const events = await fetch("data/events.json").then((r) => r.json());

document.getElementById("ask").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const problem = document.getElementById("problem").value.trim();
  const out = document.getElementById("results");
  const restated = document.getElementById("restated");
  if (!problem) return;
  const { words, picks, nearMisses } = findEvents(events, problem, Date.now());
  restated.hidden = false;
  restated.textContent = `Looking for events about: ${words.join(", ")}`;
  if (picks.length) {
    out.innerHTML = picks.map((r) => render(r.e, r.hits)).join("");
    return;
  }
  const none = `<p class="none">No events qualify for this problem right now. That's on purpose: we'd rather show nothing than waste your evening.</p>`;
  const misses = nearMisses.length
    ? `<section class="near-misses">
        <h2>Not recommended: closest near misses</h2>
        <p class="note">These did not reach the score threshold. Shown only to explain why nothing qualified.</p>
        <ul>${nearMisses.map(renderNearMiss).join("")}</ul>
      </section>`
    : "";
  out.innerHTML = none + misses;
});

document.querySelectorAll(".example").forEach((b) =>
  b.addEventListener("click", () => {
    document.getElementById("problem").value = b.dataset.problem;
    document.getElementById("ask").requestSubmit();
  })
);
