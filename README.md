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

1. Create a Supabase project and run `supabase/migrations/0001_reports_and_leads.sql` in its SQL editor.
2. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Project Settings → API Keys).

Without them, `npm run dev` keeps shared reports in memory until the server restarts, and a production build turns sharing off.

Prices live in `src/lib/catalog/models.ts`; the cost engine is in `src/lib/engine/`. See [ARCHITECTURE.md](ARCHITECTURE.md).
