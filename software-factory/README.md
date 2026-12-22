# Software factory

Give it an idea. Claude Code builds the app, and the factory decides whether the work passes. You read a proof report instead of the code.

    idea → spec (you approve) → build → checks → sabotage → proof report
                                  ↑________|          |
                                  ↑___________________|

## Run it

You need Node 22.18 or newer, git, and Claude Code signed in.

    npm run setup
    npm run demo        # the whole factory in about a minute, with a scripted agent

    node factory.mjs new my-app "One or two sentences about the app"
    # read the spec it prints; if it's wrong, pick a new name and a clearer idea
    node factory.mjs build my-app

Open `runs/my-app/report.html` while it builds. It refreshes itself.
To try the finished app: `cd apps/my-app && npm start`.

If the browser download is slow, skip it and use your own Chrome:

    export CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

Set `FACTORY_MODEL=sonnet` (or `opus`, `fable`) to choose the model.

## What makes it a factory

1. **The agent never grades its own work.** The factory runs every check itself, in a separate process.
2. **The agent can't move the goalposts.** Config, lint rules and test setup are fingerprinted. Any change to them is rejected.
3. **Every step in the spec needs a passing browser test**, and its screenshot goes in the report.
4. **The tests get tested.** John, a read-only agent, proposes ways to break the app. The factory applies each one to a copy. If no check notices, the builder must add a test that does.
5. **Corrections become rules.** This writes a lint rule for every future app:

       node factory.mjs learn "Never use alert() in screens. Instead show the message on the page."

   A rule is kept only if it rejects its bad example and allows its good one. `npm run prove` rechecks them all.

## Limits

- It builds small React, Hono and SQLite web apps. It has no accounts, deployment or extra packages.
- Browser tests prove the steps in the spec. They don't prove the spec was the right idea, so read it before you build.
- The agent runs on your computer with permission to edit files and run the two check commands. The code it writes also runs there, during tests.
