# Retro

## 1. The hardest bug I hit

Three bugs were hard in different ways. None of them crashed with a clear error in my code, which is what made them slow to find.

**Gemini rejected every request.** On Day 5 the plain-English intake failed on every call, so I couldn't test a single output. First it was the key: Google rejected it because I had pasted it with a stray `;` at the end. With that fixed, every call still failed. I traced the request one piece at a time, and Google's error said our output schema was "too complex". The schema was fine as JSON; Gemini just wouldn't accept the number ranges and the limit on list length. We stopped sending those to Gemini and kept them in our own check on the reply, so a bad answer still can't get through. It was unglamorous work: isolating a quiet integration failure until only one cause was left.

**Share links broke after deploy.** They worked locally, but the live site answered "Sharing isn't set up on this server", which the code only says when it can't find the database settings. So the code was fine and the deployment couldn't see the keys. The environment variable names in Vercel didn't match the ones the code reads. I fixed the names, and learned that Vercel's project settings, not the team ones, are what the app sees, and that a change only applies after a redeploy. It sounds obvious now, but it made me stop assuming that local behaviour carries over to production.

**The example button stacked copies.** On 14 Dec, clicking around like a real user, I pressed "Load this example into the form" twice and the form grew from two workloads to four, then six. Anyone doing that would see a bill twice as big without knowing why. Claude Code traced it to the button adding the example after whatever was in the form, so it wouldn't wipe anything typed, with nothing checking for repeats. Now it replaces the form, and a "Put mine back" link restores what was there. None of the tests pressed the button twice, which taught me to test repeated actions, not just the happy path.

## 2. A decision I reversed

At the start, routing was simple. For every workload, a fixed share of "easy" requests, 10–30% depending on the task, went to the cheapest small model rated good enough for that task. I treated "easy" as a property of the task, not of the request.

On Day 2 I found that was wrong in two ways. First, an easy question with a long prompt isn't easy for a small model. If the prompt and the answer don't fit in its context window, it can't take the request at all, and our engine could still pick it, because it only compared price and quality. Second, even when the prompt fits, small models get worse as prompts get longer, and can make things up on tasks they'd get right with a short prompt. Our quality tiers came from benchmarks run on short prompts, so they overstated how a cheap model handles a 100,000-token prompt. NoLiMa (arXiv 2502.05167) found most models lose a lot of accuracy by 32,000 tokens.

So I reversed the rule. A model is only suggested, or used for routing, if the prompt plus the response fits its window. Above 32,000 tokens, models rated below "strong" drop one tier, so fewer small models qualify, and often none does.

The customer conversations pushed this further on the last day. VR already sends easy tasks to a cheaper model and said it "sometimes leads to wrong results". So the routing advice now says to check a sample of the small model's answers before moving traffic, and to send anything it gets wrong back to the bigger model. Teams that already route can tick a box, so it isn't counted as a new saving.

## 3. How the intake prompt evolved

The input that broke it was the brief's own example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."

The early version asked the model for how many requests there were and how often. It read "nightly job that tags 200k tickets" as 200,000 every night, or 6 million a month. The sentence could also mean 200,000 in total, and a wrong guess makes the bill and the savings 30 times bigger.

First I tried fixing it with words. Explaining in the prompt that "nightly" is when the job runs, not how much it does, changed nothing: three runs out of three were still wrong. Adding more examples fixed that sentence but broke others. "Our hourly cron extracts fields from 5,000 invoices" became 3.6 million a month, and it wasn't even marked as a guess.

What worked was giving the model a smaller job. It now copies the words about timing from the text, and our code decides what they mean. If they only describe a schedule, like "nightly", the code reads the number as monthly and marks it "Estimated" so the visitor checks it.

Then that broke too. In 4 replies out of 12 the model wrote "per hour" when the text said "hourly", which brought the 3.6 million back. So the code now also checks that the copied words are really in the text, and ignores them if they aren't.

The same idea fixed two other problems: the model inventing a model name when none was given, and returning 0% for how much of a "long system prompt" repeats. The final version got all 33 test calls right over three runs. That's a small set I also tuned on, so I expect real descriptions to do a bit worse, which is why the form is always shown before anything is priced.

## 4. How I used AI coding tools

I used Claude Code for most of the build. It researched the model prices and benchmark scores, and wrote the first version of the pricing catalog, the cost engine, the tests, the form and the results page. It also drafted documentation, including parts of this file. I chose the product name and the stack, set the spec for the cost engine and the AI intake limits, and decided what to build and commit at each step.

What I didn't trust it with: the customer conversations, the prices, the commits and the keys. I held the interviews myself, and only my notes and the people's own words went into `CUSTOMER_CONVERSATIONS.md`. Where I only had a summary, I asked each person to confirm a line before quoting it. Every price had to link to the provider's own page with a check date, not come from the model's memory, and the mistake below shows why. I approved every commit and push myself, and put the API keys into `.env.local` and Vercel myself, never into the chat.

One time it was wrong: the cache read price for Claude Fable 5.2. Claude had calculated it from Anthropic's general rule that a cached prompt costs 10% of the input price, which gave $0.80 per million tokens. I asked it where mistakes were most likely, and it listed the prices it had calculated instead of reading off a page. I compared the Anthropic ones with Anthropic's pricing page. It says $0.20, because Fable 5.2 has its own 2.5% rate.

It mattered because it made the current bill look too high for teams already caching on Fable. In one example, 100,000 requests a month with 10,000-token prompts, the bill was $4,876 when it should have been $4,437, so we were overstating the savings by about $439 a month. All the tests passed, because they check the maths, not whether the prices are right.

Claude also found a gap in its own engine when I asked it to check: it ignored how long a prompt each model can accept. When I read that, I pointed out that models also get less accurate as prompts get longer. That led to the decision in question 2.

What I learned: it's fast at writing code, which saved a lot of time, but anything it calculates rather than reads directly, I still verify myself.

## 5. Self-rating

- **Discipline: 8/10.** I committed and wrote a build-log entry on all six days and kept at the dull parts like docs and price checks, though I left the customer conversations until the last day.
- **Code quality: 8/10.** The cost engine is small typed functions with 162 tests, including one that proves the savings add up exactly, and I went back to tidy shortcuts I took while moving fast.
- **Design sense: 6.5/10.** I kept the page simple and it scores 100 for accessibility on mobile, but it looks plain rather than polished, and polish from scratch isn't my strongest instinct yet.
- **Problem-solving: 9/10.** Breaking a problem down until the logic holds is where I'm most comfortable, as with the intake prompt in question 3, where giving the model a smaller job fixed what more rules couldn't.
- **Product thinking: 7.5/10.** I keep asking whether a feature helps the person using it, and each customer conversation changed the product, but I'm still learning to weigh bigger trade-offs, like TokenTrim shrinking the bills Meterline sells to.
