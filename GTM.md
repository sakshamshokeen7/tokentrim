# Go-to-market

## Who it's for

**The head of engineering, or the founding engineer who owns the LLM bill, at a Series A software company of 15–60 people.** They shipped an AI feature at least six months ago, pay $5,000–50,000 a month for LLM APIs, and still run most of it on the model they launched with.

Smaller teams are welcome, but their bills are too small for Meterline. All three people I interviewed pay $55–245 a month, so this target is untested. Bigger companies have someone whose job is already cloud costs.

## The moment they need it

The monthly invoice is much higher than last month's, and a founder or finance asks why. Or a provider releases a cheaper model and someone asks, "should we switch?" The people I interviewed looked when their CI pipeline broke, or because someone else approves the bill.

They search for things like "reduce OpenAI API costs", "cheaper alternative to GPT-4o" or "prompt caching savings". They find free token calculators that mostly tell you what a model costs. TokenTrim tells you what to change, in what order, and when it isn't worth bothering.

## Where they are

- **Hacker News:** Show HN, and the comments under model releases and price changes
- **Reddit:** r/LLMDevs, which is strict about self-promotion, so answers first and links only where they're allowed
- **Chat groups:** the Latent Space Discord and the MLOps Community Slack
- **Newsletters:** Latent Space and TLDR AI
- **X:** replies to the provider accounts and engineers who post about new models and prices
- **Incubators and campus tech groups:** one message through IIT Roorkee's incubator reached a funded startup ready to act

## First 100 users in 30 days, no paid budget

A user is someone who prices their own workload, not the example.

| Days | What I'd do | Users |
|---|---|---|
| 1–10 | Message 100 engineering leads whose product clearly uses an LLM. Offer to price their setup with them in 10 minutes, and fix whatever confuses them. | 25 |
| 5–30 | Answer two cost questions a day on Reddit, Discord and Slack with worked numbers. Link a report only where the rules allow it. | 30 |
| 11–15 | Post a Show HN on a weekday: "I priced the same LLM workload on six providers". It works without a signup, which Show HN asks for. No asking friends for upvotes. Product Hunt follows a week later. | 30 |
| 1–30 | Ask everyone who finds a big saving to send the report to whoever approves the bill. | 15 |

After that, each price change is a reason to post. Within a day, publish "what this change does to a typical support bot's bill" with an editable report. The next one is already known: Gemini 3.8 Flash doubles in price on 1 January 2027.

## The channel only Meterline has

**Real routing data.** Meterline's gateway sees which requests a small model handled well and which needed a big one. Nobody selling only a calculator can see that. It's what VR was missing: routing "sometimes leads to wrong results", and they can't tell which requests are safe.

With customers' permission and only as totals, Meterline could publish a monthly report: "what share of support, coding and extraction requests really needed a frontier model". Newsletters would have a reason to link to it, and it would replace TokenTrim's own assumption that 10–30% of requests are easy. The tool gets more accurate as Meterline grows.

## What a good first week looks like

Week 1 comes before the Show HN, so it's mostly messages and answers.

| | Good | Worrying |
|---|---|---|
| People who price their own workload | 25 | Under 10 |
| Of those, over $1,000 a month to save | 8 | Under 3 |
| Leave an email or ask for a call | 1–2 | 0 |
| Reports sent to someone else | 5 | 0 |

I'd care most about the second row. If people use it but few have much to save, I'm talking to the wrong people, and more traffic won't fix that.
