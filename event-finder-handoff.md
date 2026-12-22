# Event finder: handoff for review

Written 2026-12-22, 11:50 Israel time. Hack night is today: doors 16:00, brief 16:30, hacking 16:50 to 18:30.

## Your job
1. Review the reasoning below critically. Say what is weak, wrong or missing, including whether this idea deserves tonight at all.
2. Then continue the interview with Waseem: one question at a time, each with your recommended answer.

The full conversation is in the project thread "Define my hack night goal". Read it if you have access. Event details are in the project chat.

## What Waseem wants
- Their own business, with control of their time and place of work, room to try new ideas, engineering thinking, and closeness to clients.
- The idea should be useful to people at the event.

## Agreed by Waseem
- **Problem:** "I do not know which events to join."
- **Solution:** an app that finds the top matched events, based on the user's own problem and the people who will attend.
- **First users:** freelancers and solo founders looking for clients.
- **Worst mistake:** sending someone to an event that does not help with their problem. Waseem sees this as the result of smaller mistakes, such as not really knowing who attends or trusting outdated LinkedIn profiles.
- **Rule:** show only events that could be useful, and show none if nothing qualifies.

## Proposed by Claude, not explicitly agreed
- Tonight's goal: a working demo, plus two or three real conversations with possible clients or people who could introduce one.
- Start with paid client work and let a product grow out of repeated problems. Waseem has not responded to this directly.
- Version one uses about 20 saved events, with no live search, guest lists or LinkedIn.
- Five short user problems, with Waseem marking good and bad events for each before coding. Include cases where the right answer is "none", so an app that always says no fails.
- Four checks in the loop:
  1. The app restates the user's problem and the user confirms it.
  2. Event facts match the saved event page.
  3. Claims about people show a source and date, or say "unknown".
  4. Picks match Waseem's good and bad labels.
- An event with an unknown audience can appear if the topic clearly fits, marked as unknown.
- Demo moment: a change that looked fine and was blocked by a check.

## Checked facts
- Luma shows the full guest list only to hosts and approved guests, and hosts can hide it: https://help.luma.com/p/event-guest-list.md
- Luma API keys cover only the calendar (or organization) they were issued for, and need Luma Plus: https://help.luma.com/p/luma-api.md
- FindMyICP, a Chrome extension, picks five people to meet at a Luma event you are already going to: https://peerlist.io/999aniru999/project/findmyicp--meet-your-top-5-at-any-luma-event
- The competitor search was quick, not thorough. Nobody has yet tested whether users would pay.

## Open questions
1. Waseem's own line: "I can help [type of client] with [problem], and I want to meet [who] in the next month." It is the first test case and tonight's introduction.
2. Solo or in a team of up to three?
3. Setup before leaving: Islo account, a GitHub repo connected to Islo, an ID. No repo exists on the project yet, and Waseem has not said whether the Islo account is done.
4. Collecting the events. Offered, not started.
