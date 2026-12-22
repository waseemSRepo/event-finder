const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const css = `
:root{color-scheme:light dark;--line:light-dark(#d9dde3,#343a44);--soft:light-dark(#f4f6f8,#1b1f26);--ok:light-dark(#0a7a44,#4ccb8a);--bad:light-dark(#b3261e,#ff8a80);--dim:light-dark(#5b6472,#9aa4b2)}
body{font:16px/1.55 system-ui,sans-serif;max-width:64rem;margin:0 auto;padding:2.5rem 1.25rem 5rem;background:light-dark(#fff,#12151a)}
h1{font-size:2rem;line-height:1.2;margin:0}h2{font-size:1.2rem;margin:2.75rem 0 .75rem}p{max-width:42rem}
.status{font-weight:650}.ok{color:var(--ok)}.bad{color:var(--bad)}.dim{color:var(--dim)}
.note{background:var(--soft);padding:.7rem 1rem;border-radius:.5rem}
.proof{display:grid;grid-template-columns:repeat(auto-fit,minmax(18rem,1fr));gap:1.25rem}
figure{margin:0}img{width:100%;border:1px solid var(--line);border-radius:.5rem;display:block}figcaption{margin-top:.5rem}
.row{border-top:1px solid var(--line);padding:.7rem 0}summary{cursor:pointer}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--soft);padding:.8rem;border-radius:.5rem;font-size:.82rem;max-height:20rem;overflow:auto}code{overflow-wrap:anywhere}`;

const mark = (ok) => (ok ? '<b class="ok">Passed</b>' : '<b class="bad">Blocked</b>');

export function renderReport(state) {
  const running = state.status === "running";
  const status = {
    planned: "Spec ready for your review", running: `Running: ${state.now}`,
    done: "Every check passed", gaps: "Built, but some sabotage still goes unnoticed", failed: "Stopped: the work did not pass",
  }[state.status];

  const proof = state.features.flatMap((f) => f.steps).map((step) => `
    <figure>${state.proof[step.id] ? `<img src="${esc(state.proof[step.id])}" alt="App after: ${esc(step.text)}">` : ""}
    <figcaption><b>${esc(step.id)}</b> ${esc(step.text)} ${state.proof[step.id] ? '<span class="ok">Proven</span>' : '<span class="dim">Not proven yet</span>'}</figcaption></figure>`).join("");

  const attempts = state.attempts.map((a) => `
    <div class="row"><b>${esc(a.title)}</b>, attempt ${a.attempt}: ${mark(a.ok)}
    ${a.gates.filter((g) => !g.ok).map((g) => `<details><summary>${esc(g.name)} sent it back to the agent</summary><pre>${esc(g.output)}</pre></details>`).join("")}</div>`).join("");

  const sabotage = state.sabotage.map((s) => `
    <div class="row">${s.caught ? '<b class="ok">Caught</b>' : '<b class="bad">Not caught</b>'} ${esc(s.why)}
    ${s.fixed ? '<span class="dim">It slipped through at first, so the agent added a test that catches it.</span>' : ""}<br><code class="dim">${esc(s.file)}: ${esc(s.find)} → ${esc(s.replace || "(removed)")}</code></div>`).join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
${running ? '<meta http-equiv="refresh" content="3">' : ""}<title>${esc(state.title)}: proof report</title><style>${css}</style></head><body>
<h1>${esc(state.title)}</h1><p>${esc(state.summary)}</p>
<p class="status ${state.status === "failed" || state.status === "gaps" ? "bad" : "ok"}">${esc(status)}</p>
${state.scripted ? '<p class="note">Demo run: a scripted agent played Claude\'s part. The checks, browser tests and sabotage are real.</p>' : ""}
${state.error ? `<pre>${esc(state.error)}</pre>` : ""}
<h2>Proof that it works</h2><div class="proof">${proof}</div>
<h2>What the checks decided</h2>${attempts || '<p class="dim">Nothing built yet.</p>'}
<h2>Sabotage</h2><p>The factory breaks the finished app on purpose. If no check notices, the tests are too weak.</p>${sabotage || '<p class="dim">Not run yet.</p>'}
</body></html>`;
}
