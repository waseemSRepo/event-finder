#!/usr/bin/env bash
# Exit 2 = "not done yet": Claude sees the errors and keeps working.
# A second stop is allowed through; the factory runs every check again itself.
if grep -q '"stop_hook_active": *true'; then exit 0; fi
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
if ! output=$(npm run check 2>&1); then
  echo "Checks failed. Fix the cause:" >&2
  echo "$output" | tail -n 60 >&2
  exit 2
fi
