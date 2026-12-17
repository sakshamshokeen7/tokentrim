# TokenTrim

TokenTrim is a free calculator for engineers and founders who pay for LLM APIs. Describe what you run, and it shows what you spend today, which cheaper models meet your quality bar, and how much routing, prompt caching and batch pricing would save. It is also a lead source for Meterline, which sells committed API capacity to teams with large bills.

**Live site:** https://tokentrim-kappa.vercel.app

**Demo video:** https://youtu.be/cEySnVnGi3E

## Screenshots

**Describe your workload in plain English.** An LLM fills in the form and marks every value it guessed.

![The description box and the form it filled in, with guessed values marked Estimated](docs/screenshots/intake.png)

**See what you could save,** and how much each change contributes.

![Results showing $9,579 a year in savings and a chart of each change](docs/screenshots/results.png)

**Get a recommendation for each workload,** with the reason and the three cheapest options.

![Breakdown for a support bot: switch from GPT-4o to GPT-6.1 Terra, with three options compared](docs/screenshots/breakdown.png)

**Share the report.** Every shared link gets its own preview image.

![Link preview image reading: This team could save $4,397 a year](docs/screenshots/share-card.png)

## Quick start

You need Node.js 22 or newer.

```bash
git clone https://github.com/sakshamshokeen7/tokentrim.git
cd tokentrim
npm install
npm run dev        # http://localhost:3000
npm test           # no keys or database needed
```

The calculator works with no setup. In development, shared reports and emails are kept in memory until the server restarts.

### Environment variables

Copy `.env.example` to `.env.local`. All of them are optional.

| Variable | What it does |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Saved reports, share links, leads and the usage limits. Needed for these in production. |
| `GEMINI_API_KEY` | The plain-English box. The free tier is enough. In production it also needs Supabase, which holds its limits. |
| `AI_INTAKE_ENABLED` | Set to `false` to turn the plain-English box off without removing the key. |
| `NEXT_PUBLIC_SITE_URL` | The address used in share links. On Vercel it defaults to the production domain. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Emails the report link. To email anyone, `EMAIL_FROM` must be on a domain verified in Resend. Without one, `TokenTrim <onboarding@resend.dev>` works but only reaches your own Resend address. |

### Deploy

1. Create a Supabase project and run the files in `supabase/migrations/` in order in its SQL editor.
2. Import the repo into Vercel and add the variables above to the project's settings.
3. Deploy. Redeploy after changing a variable, because some are read at build time.

## Decisions

1. **The LLM reads, and code does the maths.** The model only turns a description into form fields, which the visitor checks before anything is priced. This gives up some flexibility, since odd setups have to fit the form, but the same input always gives the same answer and every number traces to a published price.
2. **Switch model first, then count everything else.** Each saving is measured on what the previous change left, so nothing is counted twice. That makes caching and batching look smaller than in a tool that adds up separate savings, but the total is one you could really reach.
3. **Cautious assumptions over a bigger headline.** We assume only 10–30% of requests are easy enough for a small model, though published routing research moves far more. Some teams will save more than we say. A tool that asks people to trust its numbers shouldn't promise too much.
4. **Shared reports are snapshots.** A link keeps showing the prices and savings from the day it was made, so it can't change under someone who has already sent it. The cost is that old reports go out of date, so each one shows its price date and can be priced again.
5. **A free model for the plain-English box.** Gemini's free tier means the box costs nothing to run. In return, it's sometimes overloaded, Google may use the text to improve its products (the page says so), and visitors in the EEA, UK and Switzerland only get the form. Moving to a paid key is a small change, and the $2 daily cap already counts at paid prices.

## Known gaps

- **Email only reaches my own address.** The live site sends the report link through Resend, but from Resend's test sender, because I didn't buy a domain for this project. Resend only delivers those to the account owner. For anyone else the lead is still saved, the link is shown on screen, and the page says the email didn't go through. Verifying a domain and changing `EMAIL_FROM` is all it takes to email everyone.
- **Price-drop alerts are signup only.** The form says alerts haven't started.

## More

| File | What's in it |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System diagram, data flow, cost engine and scaling |
| [PRICING_SOURCES.md](PRICING_SOURCES.md), [MODEL_TIERS.md](MODEL_TIERS.md) | Every price and quality rating, with its source |
| [PROMPTS.md](PROMPTS.md) | The prompt, the output schema and what didn't work |
| [TESTS.md](TESTS.md) | Every test and how to run it |
| [BUILD_LOG.md](BUILD_LOG.md), [DEVLOG.md](DEVLOG.md) | What happened each day, and the commits from each day |
| [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) | Three people who pay for LLM APIs, and what each changed |
| [GTM.md](GTM.md), [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md) | Who it's for, how to reach them, and whether it pays |
| [METRICS.md](METRICS.md), [LANDING_COPY.md](LANDING_COPY.md) | How I'd measure it, and the launch copy |

Prices live in `src/lib/catalog/models.ts`. After changing one, run `npm run docs:gen`.
