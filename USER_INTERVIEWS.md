# User interviews

These are the same three interviews as [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md), the file name the brief uses. The submission form asks for them under this name, so they're repeated here in full.

Three conversations with people who pay for LLM APIs. Text in quotation marks is their own words, with only spelling fixed. Everything else is my summary of what they said.

## 1. VR, founder, Stamped AI

- **Company:** AI to make manufacturing plants more efficient. Two people, early stage.
- **Model:** DeepSeek V4.1 Flash
- **Spend:** ₹5,000–10,000 a month, about $55–110

One of the two founders checks the bill at the end of the month. They last looked closely when their CI pipeline broke for the first time, after several people tested the product with their own data. The bill hasn't surprised them, because at their stage it's reasonable.

They already use two of TokenTrim's ideas. They run their reports in DeepSeek's off-peak hours, since nobody needs them instantly, and they send easy tasks to a cheaper model, though they aren't sure it's worth it:

"Routing easy tasks to a cheaper model helps the cost, but sometimes it leads to wrong results."

On TokenTrim's result: "Yes, I believe this number, since it gives the various solutions to reduce cost, semantic caching being one of them."

On 20% off through Meterline, laughing: "Yeah, then we'll go for them."

**Most surprising:** routing easy work to a cheaper model, which TokenTrim suggested with no warning, is the part they don't trust.

**What it changed:** a "We already send easy requests to a cheaper model" box, so routing isn't counted twice. Routing advice now says to check a sample of the small model's answers first and send anything it gets wrong back to the bigger model. For DeepSeek, the batch box reads "We already run this off-peak".

## 2. RC, head of IMG

- **Organisation:** IMG, a student-run open-source group that builds and runs IIT Roorkee's web and mobile apps. The institute pays.
- **Models:** GPT-6.2 Sol for a support bot that answers users' common questions, plus two Claude Max plans for the team
- **Spend:** about ₹22,000 a month (about $245) on the plans, and up to ₹5,000 (about $55) on the bot's API, though the bot gets very few requests

RC checks the bill monthly, because the institute's computer centre has to approve it.

"We don't use any way to reduce cost."

Everyone uses Claude at busy times, but the plans cost the same either way:

"Some days there is little to no use, which leads to wastage of tokens."

"If anyone offers at 20% off, it'll be really easy to pass the bill each month."

**Most surprising:** RC's guess for the bot in TokenTrim: Claude Opus 5.5 rather than GPT-6.2 Sol, 1,000,000 requests a month and 500-token prompts. TokenTrim priced that at $8,000 a month, about 140 times the real bill, and promised $48,000 a year in savings. RC knows the bill to the rupee but not the requests behind it, and nothing on the page said the starting number was wrong.

**What it changed:** an optional "What you pay for this now" field. If the numbers cost more than three times that, or under a third, the results warn: "your numbers work out to $8,000 a month, but you said you pay $55."

**For Meterline:** the buyer is the computer centre, so a bill that's easy to approve matters more than the exact saving.

## 3. AG, engineering team, BhoomiCam

- **Company:** uses satellite data for agriculture, disaster management and similar work. Funded through TIDES, IIT Roorkee's incubator.
- **Use:** an LLM only for specific tasks in parts of the product
- **Spend:** about ₹10,000 a month (about $110)

"The bill does eat our funds."

"Your website shows a much less cost. If this can be implemented, we'll be more than happy to engineer our requests in that way."

"If Meterline can indeed provide 20% off with proper functioning and no risk, we'll be interested in contacting them."

**Most surprising:** they didn't doubt the saving. They were ready to do the work, and their question was how. TokenTrim said what to change and left them to find out how.

**What it changed:** each suggested change now links to the provider's own docs: the new model's page, how caching works there, and its Batch API (or, for DeepSeek, its off-peak prices).

**For Meterline:** 20% off isn't enough by itself. They need to know it works the same and carries no risk, so the pitch has to lead with reliability.
