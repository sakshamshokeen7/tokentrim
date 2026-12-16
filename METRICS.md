# Metrics

Most people will use TokenTrim when a bill surprises them, perhaps two or three times a year. So I don't count daily users or repeat visits. What matters is whether one visit finds a real saving and leads to a conversation with Meterline.

The targets below are guesses until there is real traffic.

## North Star: qualified leads per week

People who leave an email on a report showing **more than $1,000 a month** in savings, counted once each.

- It needs both halves of the product to work: the numbers have to be worth acting on, and believable enough that someone gives their email.
- It matches what Meterline sells. A lead with a $200 bill is no use to a company selling committed capacity.
- Traffic alone can't inflate it. A big day on Hacker News with no qualified leads is a bad day.

Calls booked would be too few each week to learn from. This already works with the two tables we have:

```sql
select date_trunc('week', l.created_at) as week, count(distinct lower(l.email))
from leads l join reports r on r.id = l.report_id
where r.annual_savings > 12000 and l.intent in ('save_report', 'call')
group by 1 order by 1;
```

## Three inputs that drive it

| Input | What it tells us | First target |
|---|---|---|
| **Completion:** visitors who price their own workload, not the example | Whether the form and the plain-English box are easy enough | 25% |
| **Fit:** completed reports with over $1,000 a month to save | Whether we're reaching teams with real bills | 20% |
| **Trust:** high-savings visitors who leave an email | Whether they believe the number | 10% |

At those rates, 1,000 visitors give 250 reports, 50 of them high-savings, and 5 qualified leads.

## What I'd instrument first

A "calculated" event. Today a report is only stored when someone shares or saves it, so anyone who calculates and leaves is invisible, and none of the three inputs can be measured.

The event would hold the savings band, whether they used the text box or the form, and whether they arrived from a shared report. It wouldn't hold their text, workload names or exact numbers. Next I'd count shared-report visits that lead to a new calculation.

## The number that would change my direction

**Fewer than 10 emails from the first 200 high-savings visitors (under 5%).**

At the 10% target I'd expect about 20, so fewer than 10 is unlikely to be bad luck. It would mean people see a large saving and don't believe it, or don't want Meterline's help. I'd stop working on traffic, call the few who did sign up, and test proof: the live spot-check from the brief, which compares both models' answers on the visitor's own prompt.

If fit is the weak number instead (under 10% of reports), the tool is fine and the audience is wrong, so I'd change channels, not the product.
