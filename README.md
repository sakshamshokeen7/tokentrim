# TokenTrim

Free calculator that shows teams how much they overpay for LLM APIs: which cheaper model would do the same job, and how much prompt caching, batch pricing and routing would save. Work in progress, built for the Meterline assignment.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # cost engine + catalog tests
npm run docs:gen   # regenerate PRICING_SOURCES.md and MODEL_TIERS.md from the catalog
```

Prices live in `src/lib/catalog/models.ts`; the cost engine is in `src/lib/engine/`. See [ARCHITECTURE.md](ARCHITECTURE.md).
