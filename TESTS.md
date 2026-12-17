# Tests

162 automated tests in 12 files. They run on every push to main (`.github/workflows/ci.yml`), along with lint, type-check and a check that the generated price docs match the code.

## How to run them

```bash
npm install
npm test                                          # everything, about 5 seconds
npx vitest run src/lib/engine                     # one folder
npx vitest run --reporter=verbose                 # print every test name
npm run test:watch                                # rerun on save
```

No keys, database or internet connection needed. Calls to Gemini, Supabase and Resend are replaced with fakes.

## Where to find what the brief asks for

| Requirement | Tests |
|---|---|
| At least 5 on the cost engine | 27, in the three `src/lib/engine/__tests__/` files |
| One that proves levers aren't double-counted | `levers.test.ts`: "per-lever savings add up exactly to baseline − optimised, on random multi-line workloads" and "prices caching on the replacement model, not the model being replaced" |
| At least 2 on validating LLM output | `intake.test.ts`: the "points to the form after…" tests (not JSON, a model we don't list, cut short, empty) and the `toDrafts` tests |

## Cost engine

### `src/lib/engine/__tests__/levers.test.ts` (13 tests)

- Per-lever savings add up exactly to today's cost minus the optimised cost, on random multi-line workloads
- Caching is priced on the replacement model, not the one being replaced
- Caching does nothing when the repeated part is shorter than the provider's minimum
- Caching shows $0, never a negative saving, when volume is too low for it to pay off
- Caching is skipped if the visitor already caches, and today's cost already includes it
- Batch is skipped if the visitor already batches
- A DeepSeek user who already defers traffic is told it runs off-peak, since DeepSeek has no Batch API
- Batch takes 50% off the share that can wait, on a provider with a Batch API
- Batch explains a $0 saving when the provider won't combine batch and cache discounts
- "Must stay frontier" keeps a frontier model but still routes easy requests to a small one
- Routing tells the visitor to check a sample of the small model's answers first
- Routing isn't counted again if the visitor already sends easy requests to a cheaper model
- Classification jobs aren't routed, because the downgrade already moves the whole job

### `src/lib/engine/__tests__/recommend.test.ts` (11 tests)

- A model with cheap caching can rank above one with a lower list price
- At most three options, cheapest first
- Never recommends a legacy model, one below the quality bar, or one with a higher list price than today's
- Says so when the setup is already efficient
- Meterline's 20% comes after every other lever
- Savings map to the right results-page message ($1,000 and $50 a month)
- Never suggests or routes to a model the prompt doesn't fit in
- The response counts towards that limit as well as the prompt
- Respects a separate prompt limit where a provider has one
- Stops picking a 3B model once prompts pass 32K tokens, and says why
- Flags a current model that can't hold the prompt

### `src/lib/engine/__tests__/cost.test.ts` (3 tests)

- Prices a plain workload from the published per-token rates
- Switches to long-prompt prices above the provider's threshold
- DeepSeek: blends peak and off-peak for live traffic, and treats off-peak as the batch lever

### `src/lib/catalog/catalog.test.ts` (3 tests)

- Every provider has a flagship, mid and smallest model (DeepSeek has no mid model)
- Every price has an official https URL and a check date, and every model has a source for its tier
- Easy tasks raise a non-frontier model's tier and agentic work lowers it

## Plain-English intake

### `src/lib/intake/intake.test.ts` (40 tests)

**Turning the LLM's reply into form lines**
- Fills a line the calculator accepts and lists what was guessed
- Works out the monthly number itself from a day, hour, week, year or month (5 tests)
- Assumes a month, and marks it as a guess, when the text gives no clear period (3 tests)
- Doesn't trust a period the text never mentions
- Keeps the repeated share between 0 and 100% (2 tests)
- Shares one model between jobs only when the text names just one
- Leaves a missing model or volume empty so the form asks for it
- "Estimated" marks go away when the visitor changes that value
- "Estimated" marks survive a reload, and unknown ones are dropped

**What we send**
- Leaves out the number limits Gemini can't handle in a schema
- Gives the model no optional or extra fields
- The prompt and schema in `PROMPTS.md` match the code word for word

**Daily budget**
- Reservations can't pass the cap, and what wasn't spent is given back
- The whole reservation is kept when the cost is unknown
- Stays under $5 across any 24 hours

**`POST /api/intake`**
- Returns form lines
- Answers 503 without calling the LLM when there's no key, it's switched off, or the shared counters are missing (3 tests)
- Rejects empty, oversized and malformed input without calling the LLM
- Allows five a minute from one IP
- Stops calling the LLM once the day's budget is spent
- Spends nothing when the counters are down
- Points to the form after a timeout, an API error, text that isn't JSON, a model we don't list, a reply cut short, or an empty reply (6 tests)
- Says it's busy when the Gemini quota runs out
- Retries when the model is overloaded, then gives up
- Doesn't send text from countries where the free tier isn't allowed
- Says so when there is no workload in the text

## Form

### `src/lib/workload/draft.test.ts` (26 tests)

- Reads numbers as people type them, such as `40,000`, `1,00,000`, `40k` and `1.2M` (6 tests)
- Rejects text it can't read as a number, such as `abc`, `-5` and `40kk` (6 tests)
- Asks for every missing field on a blank line
- Converts percentages to shares and fills in the provider from the model
- Names the limit when a number is out of range
- Reads an optional monthly bill written like `$1,200` or `1.5k`, and explains one it can't read
- The example workloads can be priced
- Saved form state survives a reload unchanged
- Starts with one blank line when the saved state is missing or broken (4 tests)
- Clears a saved model that has left the catalog but keeps the rest of the line
- Loads a form saved before the routing checkbox existed, with the box unticked
- Loads a form saved before the bill field existed, with the field empty
- Never reuses an id that is still on screen

### `src/lib/workload/tips.test.ts` (6 tests)

- Picks "Also worth checking" tips from the task and the sizes entered
- Mentions response length only when responses cost more than prompts
- Shows three at most, starting with the workload that costs the most
- Lists every workload a tip covers once, biggest bill first
- Stays quiet on tiny bills
- Never promises an amount

### `src/lib/workload/bill-check.test.ts` (4 tests)

- Warns when the numbers entered price far above the bill the visitor typed in, as with a guessed request count
- Warns when they price far below it
- Stays quiet within a factor of three, or when no bill was given
- Names an unlabelled workload by its position

### `src/lib/workload/guides.test.ts` (3 tests)

- Links each suggested change to the docs of the provider it happens on
- Points DeepSeek users to its off-peak prices, since DeepSeek has no Batch API
- Has no link for routing, or for a model it doesn't know

## Reports, leads and limits

### `src/lib/reports/reports.test.ts` (23 tests)

- Report ids are 10 URL-safe characters and don't repeat; malformed ids are rejected (6 tests)
- Accepts a workload from the form; rejects no lines, more than 10, a model we don't price, a model under the wrong provider, or a negative count (6 tests)
- `POST /api/reports` prices the workload itself and ignores numbers sent by the browser
- Answers 400 for broken JSON or a made-up model, and 413 for an oversized body (3 tests)
- Saves and loads reports in memory; turns sharing off in production without a database (2 tests)
- Sends Supabase secret keys only in the `apikey` header; a failed insert is an error, not a silent loss (2 tests)
- A saved line goes back into the form unchanged
- Saves once however many buttons ask, and turns a network failure into a message (2 tests)

### `src/lib/leads/leads.test.ts` (23 tests)

- Tidies the email and drops blank optional fields
- Rejects a missing or broken email, a bad report id, an unknown spend band or intent, and a very long company name (6 tests)
- Saves the lead against the report, and a call request as its own type (2 tests)
- Says which field is wrong when the email is bad
- Answers 404 for a report that doesn't exist
- Pretends to accept the hidden bot field and saves nothing
- Allows five leads an hour from one IP, then answers 429
- Rejects bodies bigger than the form could send
- With email turned on: keeps the lead when sending fails, and emails the link when it works (2 tests)
- Takes the visitor's IP from the right header, and stores only a keyed hash of it (2 tests)
- Sends email only when both the key and the sender are set
- Turns lead saving off in production without a database
- Counts recent leads in memory and from Supabase, and stores blank fields as null (3 tests)

### `src/lib/guard/quota.test.ts` (7 tests)

- A counter stops at its limit, keeps visitors apart and restarts after its window
- A negative amount gives some back
- The Postgres counter returns the database's answer, and throws if the function is missing (2 tests)
- Counting is off in production without a database
- 20 saved reports an hour from one IP, then 429
- Reports still save when the counter is down

## Not covered by these tests

- **The real LLM.** `npm run eval:intake` sends 11 descriptions with known answers to Gemini and checks what comes back. It needs a `GEMINI_API_KEY`, so it isn't part of CI.
- **The pages themselves.** I checked layout, keyboard use, dark mode and accessibility in a browser with scripts that aren't in this repo.
