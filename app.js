// Keyword matching between the user's problem and each event's topics and audience.
// An event qualifies only if it scores at or above MIN_SCORE. Otherwise we show none.
const MIN_SCORE = 2;
const STOP = new Set("i a an the and or to of for in on with who want meet help can my me am is are at be".split(" "));

const words = (s) =>
  (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));

function score(problemWords, e) {
  const audienceText = Array.isArray(e.audience) ? e.audience.map((c) => c.claim).join(" ") : "";
  const hay = new Set(words([e.title, e.summary, ...(e.topics ?? []), audienceText].join(" ")));
  const hits = [...new Set(problemWords)].filter((w) => hay.has(w));
  return { hits, score: hits.length };
}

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

const events = await fetch("data/events.json").then((r) => r.json());

document.getElementById("ask").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const problem = document.getElementById("problem").value.trim();
  const out = document.getElementById("results");
  const restated = document.getElementById("restated");
  if (!problem) return;
  const pw = words(problem);
  restated.hidden = false;
  restated.textContent = `Looking for events about: ${[...new Set(pw)].join(", ")}`;
  const now = Date.now();
  const picks = events
    .filter((e) => Date.parse(e.start) >= now)
    .map((e) => ({ e, ...score(pw, e) }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  out.innerHTML = picks.length
    ? picks.map((r) => render(r.e, r.hits)).join("")
    : `<p class="none">No events qualify for this problem right now. That's on purpose: we'd rather show nothing than waste your evening.</p>`;
});

document.querySelectorAll(".example").forEach((b) =>
  b.addEventListener("click", () => {
    document.getElementById("problem").value = b.dataset.problem;
    document.getElementById("ask").requestSubmit();
  })
);
