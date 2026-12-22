# Event finder

Finds the events most likely to help a freelancer or solo founder with their own problem, such as finding clients. It shows no events when none qualify.

Built at the Autonomous Engineering Hack Night, Tel Aviv, 2026-12-22.

## How it works

- `index.html`, `app.js`, `style.css`: a static page. The user describes their problem; keyword matching against each event's topics, summary and audience claims picks up to five upcoming events. Below the score threshold, it shows none, followed by up to three near misses, labeled not recommended, with what each lacked.
- `match.mjs`: the matching logic as pure functions, tested by `node --test` (`test/match.test.mjs`).
- `data/events.json`: the saved events. One event per entry.
- `scripts/check-events.mjs`: runs on every PR and before every deploy. Every claim about who attends must have a source URL and a checked date, or the audience must be `"unknown"`.

## Event format

```json
{
  "id": "short-kebab-id",
  "title": "Event title",
  "url": "https://lu.ma/...",
  "start": "2027-01-10T18:00:00+02:00",
  "city": "Tel Aviv",
  "summary": "One or two sentences from the event page.",
  "topics": ["founders", "clients", "networking"],
  "audience": [
    { "claim": "Early-stage founders", "source": "https://lu.ma/...", "checked": "2026-12-22" }
  ]
}
```

Use `"audience": "unknown"` when the page does not say who attends.

## Workflow

All changes go through a branch and a pull request into `main`. Merging to `main` deploys to GitHub Pages. Only merged, deployed work counts.
