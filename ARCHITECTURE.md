# Architecture

TokenTrim is a free web app that tells a team what their LLM API bill should be. A visitor describes their workload (by form, or in plain English), gets an instant cost breakdown, and can save or share the report. It is also a lead source for Meterline.

## 1. System diagram

```mermaid
flowchart LR
  subgraph Browser
    UI["/ landing + calculator<br/>(React client component)"]
    LS[(localStorage<br/>form state)]
    ENG1["Cost engine<br/>(pure TS, same module as server)"]
    UI <--> LS
    UI --> ENG1
  end

  subgraph Vercel["Vercel: Next.js App Router"]
    INTAKE["POST /api/intake"]
    FLAG{"key set and<br/>intake enabled?"}
    REPORTS["POST /api/reports"]
    LEADS["POST /api/leads"]
    RPAGE["/r/[id]<br/>server-rendered, per-report meta tags"]
    OG["/r/[id]/opengraph-image<br/>dynamic PNG"]
    ENG2["Cost engine<br/>(recompute; never trust client numbers)"]
    INTAKE --> FLAG
    REPORTS --> ENG2
  end

  LLM[["Google Gemini<br/>3.5 Flash-Lite, JSON Schema output"]]
  DB[("Supabase Postgres<br/>reports | leads | quotas")]
  MAIL[["Resend"]]

  UI -- "plain-English text" --> INTAKE
  FLAG -- "no" --> FALLBACK["{ ok: false, error } → manual form"]
  FLAG -- "yes" --> CAPS{"IP limits and<br/>daily budget OK?"}
  CAPS <-- "take_quota: count, reserve worst case, settle" --> DB
  CAPS -- "no" --> FALLBACK
  CAPS -- "yes" --> LLM
  LLM -- "valid" --> UI
  LLM -- "timeout / invalid / error" --> FALLBACK
  FALLBACK --> UI

  UI -- "Share or email (lazy)" --> REPORTS --> DB
  UI -- "email + reportId" --> LEADS
  LEADS -- "1. count recent leads from this IP<br/>2. insert lead" --> DB
  LEADS -- "3. send if configured (try/catch)" --> MAIL
  RPAGE -- "reports table only" --> DB
  OG -- "reports table only" --> DB
```

## 2. Data flow: plain-English input to final report

1. **Describe.** The visitor types something like *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."* The box stops at 2,000 characters. It is only on the page when the intake has a key and isn't switched off.
2. **`POST /api/intake`** checks these in order and stops at the first one that fails:
   1. `GEMINI_API_KEY` is set, `AI_INTAKE_ENABLED` isn't `false`, there is a shared counter store, and the visitor isn't in the EEA, UK or Switzerland, where Google's terms don't allow the free tier.
   2. The body is small enough and passes Zod (text of 1 to 2,000 characters).
   3. The per-IP limits: 5 a minute and 20 a day.
   4. The daily budget. Before the call it reserves the most that call could cost (every byte of the prompt, schema and text counted as a token, plus the full output limit, under $0.01). If that would take the day past $2, the LLM isn't called. After the call the reservation is swapped for the real cost from the response's `usage`. If the cost is unknown, as after a timeout, the full reservation stays.
   5. One call to Gemini 3.5 Flash-Lite: JSON Schema output, minimal thinking, at most 1,600 output tokens. The whole exchange gets 15 seconds, including up to two quick retries if Google says the model is overloaded.
   6. Zod checks the reply against the same schema, and the model has to be one in our catalog.
   7. Plain code converts it to form lines: "1,500 a day" becomes 45,000 a month here, not in the LLM. A model the text never names is dropped, and a number with no clear period is read as monthly and marked as an estimate.
3. **Response.** `{ ok: true, lines }`, where each line lists which of its values were `estimated`. Any failure returns `{ ok: false, error }` with a message that points to the form, which works without the AI.
4. **Review.** The lines fill the same form the manual path uses. Guessed values are marked "Estimated" until the visitor changes them. A model or volume the text didn't mention stays empty, because those two decide the bill. Nothing is costed until the visitor presses **Calculate savings**.
5. **Calculate in the browser.** The engine is pure TypeScript with no I/O, so results are instant. It and the results view are downloaded when the visitor first touches the form, not with the page, which keeps the page fast to start on a phone. Form state is saved to `localStorage` on every change and survives reloads.
6. **Results.** Headline numbers, a per-line breakdown with a one-sentence reason and, for each change, a link to the provider's own docs on how to make it (`workload/guides.ts`), the top three options per line, a warning if a workload prices more than three times above or below the monthly bill the visitor typed in (`workload/bill-check.ts`), a chart of what each lever contributes, up to three "also worth checking" tips (`workload/tips.ts`) chosen by simple rules and deliberately without a savings figure, and either the Meterline call offer (savings over $1,000/month) or an honest "you're already efficient" message with a price-drop alert signup (under $50/month).
7. **Share, email or call → `POST /api/reports`**, called lazily, only on the first Share click, email submit or call request. All three share one saver per estimate, so using more than one still stores a single report. The server re-validates the lines with the Zod schema, ignores any numbers the browser sends, re-runs the engine, and stores the inputs, a snapshot of the result and the pricing version. Saves are limited to 20 per IP per hour by a counter in Postgres (`take_quota`, see §4). If the counter is down the save goes through, because a stray row costs less than a broken share button. It returns a short unguessable id.
8. **Email → `POST /api/leads`.** The same endpoint takes "save this report" (`intent: save_report`) and, when savings pass $1,000 a month, "book a call with Meterline" (`intent: call`). When the bill is already lean (under $50 a month to save), the save box becomes "tell me when prices drop for my stack" (`intent: price_alert`); the signup is stored, but no alerts are sent yet and the form says so. The call button also appears on shared report pages, so someone who was sent a report can ask for a call too. The body is capped at 4 KB and checked with Zod (email, optional company, role and spend band, each with a length limit). A hidden honeypot field catches simple bots: if it's filled in, the API answers as if it worked and saves nothing. The rate limit is 5 leads per IP per hour, counted in the `leads` table itself by `ip_hash`, so it holds across serverless instances without another service. Then the lead is inserted into Supabase **first**. Only after that is the email sent, inside `try/catch`. If sending fails, the lead is still saved and the user still gets the `/r/[id]` link on screen. Sending needs `RESEND_API_KEY` and `EMAIL_FROM`. Resend only emails arbitrary addresses from a verified domain, which this deployment doesn't have, so it sends from Resend's test address (`onboarding@resend.dev`), which only delivers to the account owner. Other sends fail inside the `try/catch`; the API returns `emailOn: true, emailed: false`, and the page says the email didn't go through and shows the link. With neither variable set, the page says we don't send email.
9. **Public page `/r/[id]`.** Server-rendered from the `reports` table. `generateMetadata` writes per-report `og:*` and `twitter:*` tags that point to `/r/[id]/opengraph-image`, which draws the savings figure.

## 3. Cost engine

Pure functions in `src/lib/engine/`, with no I/O and no AI. The catalog (prices, provider rules, quality tiers) is passed in as an argument, which keeps the engine testable with fixture catalogs.

| File | Role |
|---|---|
| `types.ts` | The workload line type, its limits, and result types |
| `schema.ts` | Zod schema for a workload line, used for API bodies and LLM output. Not imported by the browser code |
| `cost.ts` | Effective rates for a model (long-context prices, DeepSeek time-of-day blend) and the monthly cost of a plan |
| `levers.ts` | Applies the levers in order and records what each one saved |
| `recommend.ts` | Picks the model, ranks the top three options, writes the reason and warnings, totals the report |

### Quality bar

Each model has a tier per task type: `frontier`, `strong`, `basic` or `limited`. Tiers are computed from the Artificial Analysis Intelligence Index plus a documented per-task adjustment (see `MODEL_TIERS.md`). On prompts over 32K tokens, models with a base tier below `strong` drop one more tier, because accuracy falls with prompt length and weaker models tend to fall further. The user's requirement maps to a minimum tier:

- must stay frontier → `frontier`
- good enough is fine → `strong` or better
- cheapest that works → `basic` or better

### Lever order

Every lever is measured against the state the previous lever left, so `saving(lever i) = cost(after i−1) − cost(after i)`. The per-lever savings therefore add up exactly to `baseline − optimised`, and no saving can be counted twice. The test suite checks this on randomised multi-line workloads.

| # | Lever | What it does |
|---|---|---|
| 0 | Baseline | The current model at list price. If the user already caches or batches, that is included here. |
| 1 | **Model downgrade** | Candidates are non-legacy models that can hold the prompt and response, are rated at or above the required tier for the task, and are no more expensive than the current model at list price. The winner is the candidate with the **lowest cost after levers 2–4**, not the lowest list price: a model with cheap cache reads can beat one with a lower sticker price. The top three candidates become the options table. |
| 2 | **Routing** | Skipped if the user already sends easy requests to a cheaper model, for classification (lever 1 already moves the whole job) and when the chosen model is already a small model. Otherwise a fixed share of "easy" requests goes to the cheapest small model that fits the prompt and is rated at least `basic` for the task: chat and RAG 30%, summarisation and code 20%, agentic 10%. This also applies under "must stay frontier": the hard requests stay on a frontier model, and only the easy ones move. The result tells the user to check a sample of the small model's answers before moving traffic, and to send anything it gets wrong back to the bigger model. |
| 3 | **Prompt caching** | Skipped if the user already caches, or if the repeated prefix is shorter than the provider's minimum. Cold writes come from the provider's cache lifetime: a 5-minute TTL means at most about 8,640 writes a month, each at the provider's write price, with every other request reading at the cache price. If writes would cost more than the reads save (low volume), caching is not applied and the lever shows $0, never a negative number. |
| 4 | **Batch** | Skipped if the user already batches. The provider's batch discount applies to the share of traffic that can wait 24 hours. Providers that don't allow batch and cache discounts together (`batchStacksWithCache = false`) are priced without caching on the batched share. |
| 5 | **Meterline committed capacity** | A flat 20% off whatever is left after lever 4 (assumption given in the brief). Shown separately as "With Meterline", because the user can't do it alone. |

**Why downgrade comes first.** It changes the price sheet every later lever is computed on. Caching savings on a model we are about to replace are not real savings, so caching and batch are always priced on the model the user would actually run.

**Why routing runs after the downgrade, not before.** Both levers move traffic to a cheaper model. If routing ran first, sending 30% of requests to a small model and then downgrading the rest would count part of "move to a cheaper model" twice, and the routing share would be computed against a model we are about to drop. Running it second means routing only claims what is left after the best single-model choice: the gap between the chosen model and a small model, on the easy share of traffic.

### Provider quirks the engine handles

- **Long-context prices.** Haiku 5.5 above 100K input tokens and GPT-6.3 Astra above 272K are billed at higher rates.
- **DeepSeek time-of-day pricing.** It has no batch API; off-peak hours are 50% of peak. Real-time traffic is assumed to be spread evenly across the week (35 peak hours, 133 off-peak), which is 60.4% of the peak price. Deferrable traffic can run fully off-peak, which is DeepSeek's version of the batch lever (17.2% off the blend).
- **Providers without a cache price** (Qwen3.5 9B on Together) never get caching savings.

### Why the engine is not an LLM

Every number has to trace to a published price and a stated assumption, and the same input has to give the same answer on the results page, in the stored snapshot and in the OG image. An LLM gives neither. The only LLM in the product turns free text into the same structured form a human would fill in, and the human checks it before anything is costed.

## 4. Data model (Supabase Postgres)

```sql
create table reports (
  id               text primary key,      -- 10-char nanoid, unguessable
  created_at       timestamptz not null default now(),
  pricing_version  text not null,         -- PRICES_CHECKED date, e.g. '2026-12-11'
  inputs           jsonb not null,        -- workload lines; no PII
  result           jsonb not null,        -- snapshot rendered on /r/[id]
  monthly_current  numeric not null,
  monthly_optimized numeric not null,
  annual_savings   numeric not null
);

create table leads (
  id          uuid primary key default gen_random_uuid(),
  report_id   text references reports(id),
  email       text not null,
  company     text,
  role        text,
  spend_band  text,
  intent      text not null check (intent in ('save_report', 'price_alert', 'call')),
  ip_hash     text,
  created_at  timestamptz not null default now()
);
```

- **`quotas` holds counters for rate limits.** The `take_quota` function adds to a counter only if that keeps it within the limit, in one statement, so two requests arriving together can't both take the last slot. Only the server's role can run it. The SQL is in `supabase/migrations/0002_quotas.sql`.
- **IPs are never stored.** `ip_hash` is an HMAC-SHA-256 of the IP keyed with the server secret, enough to count requests from one address but not reversible by trying every IP.
- **PII is stripped by construction.** `/r/[id]` and its OG image query `reports` only. Email and company live in `leads`, and no public code path reads that table.
- Row-level security is on, with no public policies. Only server routes, using the secret key (`SUPABASE_SECRET_KEY`), touch the database, through Supabase's REST API with plain `fetch`, so no client library ships. The key never reaches the client bundle. The schema is in `supabase/migrations/`.
- Without Supabase settings, development keeps reports in memory and production turns sharing off with a clear message, rather than handing out links that break on the next deploy.
- A shared report is a **snapshot** ("prices as of 11 Dec 2026"), so a link people have already shared doesn't change silently when prices change.

## 5. Resolved decisions

| # | Decision | Why |
|---|---|---|
| 1 | **Name: TokenTrim** | Says what it does (cut the token bill) in two syllables; works as a URL and a hashtag. |
| 2 | **Supabase Postgres, `reports` and `leads` fully separate; reports created lazily** | Real Postgres with a dashboard for looking at leads. Keeping PII in its own table makes the public page safe by construction. Creating the report only on Share, email or a call request avoids a database row for every Calculate click, and the form state lives in `localStorage` until then. |
| 3 | **LLM intake: Gemini 3.5 Flash-Lite on the free tier, JSON Schema output, guards that fail closed** | A small model should be enough for extraction, and this one costs nothing at our traffic. The price of free: Google may use the text to improve its products, which the page says, and visitors in the EEA, UK and Switzerland get the form only. One Zod schema both shapes the request and checks the reply, so invalid data never reaches the form. If the counters are down the intake stops rather than spend uncounted money. The prompt and the reasoning are in `PROMPTS.md`. |
| 4 | **Leads: save first, email second** | Losing a lead because the email provider failed would be the worst failure for a lead-gen tool. The Resend call is wrapped in `try/catch` after the insert. |
| 5 | **Workload line schema** | `provider`, `modelId`, `requestsPerMonth`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityNeed`, `repeatedPrefixShare`, `batchableShare`, plus optional `alreadyUsingCache`, `alreadyUsingBatch` and `alreadyRouting` (default `false`), so teams already using caching, batch (or DeepSeek's off-peak hours) or routing aren't shown savings they already have, and an optional `monthlyBill` that isn't priced, only compared with what the numbers cost. |
| 6 | **Deterministic cost engine with a fixed lever order** | See §3. |

## 6. Keeping LLM cost and latency bounded

- One LLM call per intake, only when the visitor presses the button. Input is capped at 2,000 characters and output at 1,600 tokens, so the worst case is known before the call.
- Each IP gets 5 calls a minute and 20 a day.
- **Daily cap of $2**, below the brief's $5 limit, kept by the reserve-then-settle counter in Postgres. The check and the addition are one SQL statement, so simultaneous requests can't slip past it together. The day is a UTC date, so even spending two days' budget around midnight stays under $5 in any 24 hours. On the free tier the real bill is $0. We count at paid prices anyway, so the cap already holds if billing is turned on.
- **When the cap is hit:** `/api/intake` answers 503 without calling the LLM, and the page says we've read as many descriptions as we can today and points to the form. Calculating, sharing and saving keep working.
- **If the counters can't be reached,** the intake refuses. Saving a report does the opposite and goes ahead, because that costs nothing.
- **If Gemini is overloaded or its free quota runs out** (15 requests a minute for the whole site), the page says it's busy and points to the form. In testing the free tier had spells of this, which is the main cost of not paying.
- 15 seconds at most, with up to two retries inside that and only for an "overloaded" answer. Replies usually took 1 to 5 seconds.
- `AI_INTAKE_ENABLED=false` turns the feature off after a redeploy.

## 7. Why this stack

| Choice | Why | Alternatives considered |
|---|---|---|
| **Next.js (App Router), React, TypeScript** | The share loop needs per-report `<meta>` tags rendered on the server, because link-preview crawlers (X, Slack, LinkedIn, WhatsApp) don't run JavaScript. Next gives `generateMetadata`, `opengraph-image.tsx` and API routes in one deploy. A static landing page helps reach Lighthouse ≥ 85 on mobile. The calculator itself is an ordinary React client component. | **Vite + React SPA**: lighter, but the per-report meta tags, OG endpoint and API functions would each have to be built separately. |
| **Tailwind** | Fast, consistent styling with no runtime CSS cost. | MUI or Mantine: larger bundles, which hurt the Lighthouse score. |
| **Hand-drawn SVG chart** | One lever chart doesn't justify a charting library. | Recharts. |
| **Zod** | One schema validates the API body and the LLM output, and a compile-time check keeps it in step with the `WorkloadLine` type. The form checks the same limits by hand. Keeping Zod out of the browser, and loading the engine on first use, cut the page's own JavaScript from 145 KB to 29 KB (minified) and lifted the local mobile Lighthouse score from about 89 to about 93. | — |
| **Supabase Postgres** | Real Postgres, free tier, easy to inspect leads. | Neon with Drizzle would work equally well. |
| **Postgres for rate limits and the spend cap** | Counters have to be shared between serverless instances, and the database already is. One small SQL function does it, with no extra account or key. | Upstash Redis: faster, and worth it at higher traffic. An in-memory counter doesn't work on serverless. |
| **Resend** | Simplest API and a free tier. Needs a verified domain to email arbitrary addresses; until there is one, the test sender only reaches the account owner, and moving to a domain is one environment variable. | Postmark; SES (its sandbox only sends to verified recipients). |
| **Vitest** | Fast and TypeScript-native. | Jest. |

## 8. Code layout

```
src/
  app/
    page.tsx                      landing + calculator
    r/[id]/page.tsx               public report (SSR + generateMetadata)
    r/[id]/opengraph-image.tsx    dynamic OG image
    api/intake/route.ts
    api/reports/route.ts
    api/leads/route.ts
  lib/
    catalog/   models.ts (prices, source URL, check date), tiers.ts, assumptions.ts
    engine/    types.ts, cost.ts, levers.ts, recommend.ts  (pure, unit-tested)
    reports/   id, request schema, storage (Supabase or in-memory), loader shared by page and OG image
    leads/     form options, request schema, storage with the per-IP count, Resend mailer
    supabase.ts  REST helper: secret-key headers, no caching, 5-second timeout
    intake/    schema, prompt, Gemini call, daily budget
    guard/     IP hashing, quota counters
scripts/eval-intake.ts            runs the real prompt on descriptions with known answers
scripts/gen-docs.ts               writes PRICING_SOURCES.md and MODEL_TIERS.md from the catalog
.github/workflows/ci.yml          lint, type-check, tests, generated-docs check
```

Prices exist in exactly one place, `src/lib/catalog/models.ts`. `PRICING_SOURCES.md` and `MODEL_TIERS.md` are generated from it, and CI fails if they are out of date, so a price can't reach the engine without a source URL and a check date.

## 9. Scaling to 10,000 reports a day

10,000 reports a day is about 0.12 per second, so raw throughput is not the problem. Cost and third-party quotas are:

- **LLM:** if half the visitors use the intake, that's 5,000 calls a day. Plan on paying by then. With about 2,000 input and 500 output tokens a call, Gemini 3.5 Flash-Lite would cost about $9.25 a day and GPT-6 Luna about $2.25, so I'd test Luna on the same descriptions (`npm run eval:intake`), switch if it does as well, and raise the cap to match. Paying for either also lifts the country limit that comes with Gemini's free tier. Cache repeated descriptions and alert on the spend counter.
- **Email:** Resend's free tier is 100 emails a day. Move to a paid plan and send from a queue (Upstash QStash or Vercel Queues) instead of inline.
- **Database:** use Supabase's connection pooler for serverless functions and add an index on `reports(created_at)`. 10,000 rows a day is small for Postgres.
- **Public pages and OG images** never change once created, so cache them at the CDN with a long `s-maxage`. Most share traffic then never reaches the database.
- **Abuse:** move the per-IP limits into Vercel Firewall rules in front of the functions, and add a Turnstile challenge to the lead form if bot signups appear.
