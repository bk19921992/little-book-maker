# Homepage trial

## Delivery

A opens a sample cover. B chooses a genre from the shelf. C edits a story sentence. D opens at bedtime. D is the reference design and the fallback if tab storage is unavailable. On / and a fresh guest /app, new tabs draw from four equal intervals. A tab retains its assignment for up to 24 hours. Existing plans, interrupted illustration jobs, signed-in editor access and authentication links take precedence on /app.

Use /?home=A through /?home=D to inspect an individual design without adding trial counts. These links lead into real generation and checkout. Stop before requesting a plan when checking production. Use /app?setup=full for the full wizard. No account or payment gates move. Print stays off.

## Measurement

Use only aggregate reads in the production project. For the initial screen, read completed UTC days after launch, excluding the partial launch day. For a subsequent test use a fresh assignment key and restart totals after a full day of washout.

```sql
select day, edition,
  sum(hits) filter (where milestone='shown') as shown,
  sum(hits) filter (where milestone='start') as starts,
  sum(hits) filter (where milestone='review') as reviews,
  sum(hits) filter (where milestone='plan') as plans,
  sum(hits) filter (where milestone='issue') as issues,
  sum(hits) filter (where milestone='join') as account_prompts,
  sum(hits) filter (where milestone='editor') as editor_entries,
  sum(hits) filter (where milestone='pdf') as pdfs_ready
from make_metrics.home_daily
where day >= date '2026-12-21' and day < (now() at time zone 'UTC')::date
group by day, edition order by day, edition;
```

Null sums are zero. Check that each edition receives traffic and that totals are plausible before comparing them. A shown event represents a measured tab assignment. Start means a setup action. Review means Create opened with choices. Plan means a usable plan returned. Issue means guest planning failed or a plan needed repair. Join is a request for the account prompt. Editor and PDF are milestones, not proof of a completed download or sale. No names, answers, story IDs, payment details or user IDs belong in the counters.

A guest who reloads the same review can resume counting only if this tab already recorded shown, start and review in its current assignment. Opening a forced homepage clears the continuation marker. A direct setup or sign-in link is outside the test. Never fill in missing stages from unrelated app visits.

Counters are best effort and deduplicated per tab. Privacy preferences, blocked requests, loss of the currently running page during email confirmation, cross-day events, returning customers and multiple tabs all limit precision. Public increments can be spoofed. Never use counters for access, billing or proof of purchases. Investigate surprising changes against independent traffic and backend totals before acting.

## Decisions

- Primary measure is usable plans per measured tab. Inspect starts, review, plan issues, account prompts, editor entry and PDF readiness separately. Keep physical book purchases separate. Only independently verified, distinct live paid print orders accepted by the printer count towards the five-order goal. Exclude tests, duplicates, refunds and disputes.
- Check for broken flows daily. On confirmed regressions, fix or withdraw the affected edition through the tested release process. If no measured traffic arrives, compare against public pageviews and check collection before changing designs.
- At the first review after 14 complete days with at least 50 measured tabs per design and 20 plans total, shortlist the two strongest plan rates if the data is credible. Compare issue rates and progression to the editor. Do not advance a broken design. This is exploratory. If still underpowered after 28 days, report the traffic shortfall and use B and D as a design-led shortlist only if both are healthy. No conversion winner is implied.
- Confirm with a fresh equal split between the two finalists. Plan a single fixed comparison before launching, using the observed baseline and a meaningful effect size. Use fresh data, a minimum of two full weeks, a 95% confidence interval for the rate difference and no material deterioration in planning errors or downstream completion. If inconclusive, retain the reference finalist. No promotion just because one day looks better.
- Changes to allocation go through a reviewed PR, typecheck, full unit tests, browser checks at 320/375/650/1280 px, green CI, then production verification. Change only homepage allocation and measurement version for a new phase. Keep all original price, auth, print and payment constraints in force.
