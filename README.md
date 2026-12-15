# TokenTrim

Free calculator that shows teams how much they overpay for LLM APIs: which cheaper model would do the same job, and how much prompt caching, batch pricing and routing would save. Work in progress, built for the Meterline assignment.

**Live:** https://tokentrim-kappa.vercel.app

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # engine, catalog, form and report tests
npm run docs:gen   # regenerate PRICING_SOURCES.md and MODEL_TIERS.md from the catalog
```

The calculator works with no setup. Share links need a database:

1. Create a Supabase project and run the files in `supabase/migrations/` in order in its SQL editor.
2. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Project Settings → API Keys).

Without them, `npm run dev` keeps shared reports and saved emails in memory until the server restarts, and a production build turns sharing and saving off.

Saving a report by email stores the lead in Supabase and shows the link on screen. To also email the link, set `RESEND_API_KEY` and `EMAIL_FROM` (an address on a domain verified in Resend). The live site doesn't send emails yet because it has no verified domain.

"Describe it in your own words" appears when `GEMINI_API_KEY` is set (the free tier is enough). It is limited to 5 descriptions a minute and 20 a day per IP, and $2 a day in total. In production it also needs the database, which holds those counters. `npm run eval:intake` tries the prompt on descriptions with known answers. The prompt and the reasoning behind it are in [PROMPTS.md](PROMPTS.md).

Prices live in `src/lib/catalog/models.ts`; the cost engine is in `src/lib/engine/`. See [ARCHITECTURE.md](ARCHITECTURE.md).
