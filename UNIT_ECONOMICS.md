# Unit economics

Meterline is fictional, so every input here is my assumption unless stated. The 20% discount comes from the brief.

## What a customer is worth

| | |
|---|---|
| LLM usage at list price, **after** TokenTrim's savings | $6,000 a month |
| Customer pays Meterline (20% off) | $4,800 a month, **$57,600 a year** |
| Meterline buys that capacity at 32% off list | $4,080 a month |
| Gross profit (15% margin) | **$720 a month** |
| Kept for 24 months | **$17,280** |

With 70% renewing yearly, a contract would last about 3.3 years. I use two, because falling model prices will shrink contracts.

**The catch:** TokenTrim cuts the bill before Meterline sells to it. So a big *saving* doesn't always mean a good *customer*. A team going from $2,000 to $300 is offered a call, but would earn Meterline only $36 a month. Sales should put bills that are still over about $2,000 a month first. The interviews bear this out: API bills of $55–110 a month would earn Meterline $7–13 each.

## Cost to win a customer

Time is costed at $50 an hour. Sales costs $250 per call and $750 for setup. One call in five becomes a customer, so sales adds 5 × $250 + $750 = **$2,000** per customer.

Calls come from 4% of high-savings reports, or 20% where I've spoken to the person directly.

| Channel (one quarter) | Time | Reports | High savings | Calls | Customers | CAC |
|---|---|---|---|---|---|---|
| Show HN and Product Hunt | $1,000 | 500 | 10% | 2.0 | 0.40 | $4,500 |
| Answering in communities | $1,500 | 200 | 20% | 1.6 | 0.32 | $6,700 |
| 100 direct messages | $2,000 | 25 | 50% | 2.5 | 0.50 | $6,000 |
| Price-change posts | $1,000 | 400 | 15% | 2.4 | 0.48 | $4,100 |
| Meterline's routing data | $1,500 | 500 | 20% | 4.0 | 0.80 | $3,900 |
| **Total** | **$7,000** | **1,625** | | **12.5** | **2.5** | **$4,800** |

A customer is worth 3.6 times what they cost, and pays that back in about 7 months. Community answers and direct messages fall just under the usual 3-times target. I'd still do them first, because they teach the most. Running the tool costs almost nothing: the LLM is on a free tier, and would be about $0.002 a description if paid.

## Conversion rates needed

Each report costs $7,000 ÷ 1,625 = $4.31. With one call in five closing:

| | Report → call | Report → customer |
|---|---|---|
| Break even | 0.14% | 1 in 3,500 |
| Healthy (worth 3 times the cost) | 0.57% | 1 in 870 |
| **This plan** | **0.77%** | **1 in 650** |

The plan can miss its call rate by about a quarter and stay healthy.

## $1M ARR in 18 months

- $1M ÷ $57,600 = **18 customers**. Some early contracts won't renew, so sign **20**.
- 20 customers need 100 calls and 13,000 reports.
- Contracts take about three months to close, which leaves 15 months: **about 870 reports a month**, against 540 in the plan above.
- Cost: 20 × $4,800 = $96,000.

What would have to be true:

1. Report volume grows 60% over the plan and **stays there**, so sharing and price-change posts must keep working after the launch.
2. Customers still spend $6,000 a month after optimising. At $3,000, it takes 40 customers.
3. One call in five closes, and 70% of contracts renew. AG would switch only "with proper functioning and no risk". If that cuts closing to one in eight, CAC rises to $7,230 and a customer returns 2.4 times its cost.
4. Meterline really can buy at 32% off. At 28% off, the margin falls to 10% and a customer is worth $11,520.

**$1M ARR is revenue, not profit.** At 15% margin, 18 customers bring in about $156,000 a year in gross profit. The margin matters more than the traffic, so it's the first number I'd check with Meterline.
