# Factory app
What to build is in SPEC.md.

## Commands
- `npm run check` runs types, lint and unit tests.
- `npm run e2e` builds the app and runs the browser tests.

## Where things live
- `src/ui/`: screens. HTTP calls go in `api.ts`, data loading through `useLoad.ts`.
- `src/server/`: routes in `app.ts`, SQLite in `db.ts`.
- `src/shared/`: types both sides use.
- `tests/e2e/`: browser tests. Import `test` and `expect` from `./app.ts`; each test gets its own server and empty database.
- The `example` files show the pattern. Copy it, then delete them.

## Rules
- Edit only `src/`, `tests/` and `index.html`. The factory rejects changes anywhere else, including new dependencies.
- If a check blocks you, fix the cause.
- Prefer the simplest thing that works. Comment only a "why" the code can't show.

## Done means
- Both commands pass.
- Every step in SPEC.md has a browser test whose title starts with its id, like `[F1.2] ...`, and that test does what the step says.
