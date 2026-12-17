# Dev log

The day-by-day write-up (hours, what shipped, what I learned, where I got stuck) is in [BUILD_LOG.md](BUILD_LOG.md), in the format the brief asks for. This file is the matching commit history, grouped by day, so the two can be compared side by side.

## Day 1 — 2026-12-11

Hours worked: 6

- `d6e0201` chore: init next app with ts, tailwind, vitest
- `d980713` feat: add model pricing catalog for 6 providers
- `eb15ff3` feat: quality tiers per task from AA index
- `04af2d1` feat: cost engine with ordered levers
- `59deb18` test: lever invariant, cache edge cases, ranking
- `0ddca76` docs: generate pricing + tier docs from catalog

## Day 2 — 2026-12-12

Hours worked: 5

- `9c57864` docs: architecture writeup
- `a26e3a4` ci: lint, typecheck, test on push
- `c3c995a` docs: build log day 1
- `815dfc9` fix: correct Fable 5.2 cache read price
- `9f09847` fix: respect context limits and rate weaker models lower on long prompts
- `ec71b61` feat: workload form and results page
- `068546e` feat: add GPT-6.3 Astra, Gemini 4 Neon and Hydrogen

## Day 3 — 2026-12-13

Hours worked: 5

- `9348bf3` docs: build log day 2
- `2ed0e52` docs: note Together's cache minimum varies by model
- `3ee4cce` feat: share links for reports
- `a8c1953` ci: generate route types before type-checking
- `4d7a065` docs: live URL and setup for share links
- `4bf9b40` docs: build log day 3

## Day 4 — 2026-12-14

Hours worked: 4

- `bf9dabc` feat: save reports by email
- `3396fd3` feat: book a call with Meterline on high savings
- `72ced99` fix: load the example in place of the form instead of adding it again
- `93b3f87` docs: build log day 4

## Day 5 — 2026-12-15

Hours worked: 4

- `fbcd316` feat: price-drop signup for lean workloads
- `3dad557` feat: limit how many reports one visitor can save
- `e80decb` feat: describe your workload in plain English
- `ca5aa9c` feat: read descriptions with Gemini's free tier
- `55c43b7` fix: work out the repeated prompt share in code
- `fad88a1` docs: build log day 5

## Day 6 — 2026-12-16

Hours worked: 3

- `e856fc4` feat: suggest savings we can't price
- `bc4af2e` fix: say that shared reports show workload names
- `4ef536a` chore: recheck every price against the official pages
- `fc159ca` docs: add tests, metrics and landing copy
- `1f48054` docs: full README with screenshots and decisions
- `71cb375` docs: add go-to-market and unit economics
- `4446671` docs: build log day 6

## Day 7 — 2026-12-17

Hours worked: 4

- `7c6092a` feat: don't count routing a team already does
- `9d1ca8f` feat: warn when the numbers don't match the bill
- `99604cf` feat: link each change to the provider's docs
- `b964280` docs: add customer conversations
- `baa3830` docs: add retro
- `48c3564` feat: tell visitors when an email didn't go through
- `26c2aa8` docs: build log day 7
- `50f68c6` docs: add demo video link

