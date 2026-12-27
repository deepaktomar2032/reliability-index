# Thin-File Reliability Index

A NestJS service that syncs a user's bank transactions from the Banking API and computes an
explainable Reliability Index (0–100). The assignment is in [challenge.md](challenge.md).

## Setup and run

You need Node.js 22 or newer. The database is Postgres running in memory inside the process
(PGlite), so there is no database or container to start, and the data is gone after a restart.

Put the environment variables you received in `.env`, then:

```bash
npm install
npm run start:dev        # http://localhost:3000
```

Without those values: copy `.env.example` to `.env`, set `BANKING_API_BASE_URL` to the Banking API
URL in [challenge.md](challenge.md) and `BANKING_API_KEY` to any non-empty token.

Other commands:

- `npm test` runs all tests (unit and end-to-end) three times, in UTC, Berlin and Tokyo,
  so a date bug in any time zone fails.
- `npm run build && npm run start:prod` runs the production build.

## Example requests

Both are also in [docs/reliability-index.http](docs/reliability-index.http).

```bash
curl -X POST localhost:3000/api/users/user_1001/sync
# {"user_id":"user_1001","synced_accounts":2,"new_transactions":458,"duplicate_transactions":0,...}

curl 'localhost:3000/api/users/user_1001/reliability?as_of=2026-02-20'
# {"user_id":"user_1001","reliability_index":64,"score_band":"MEDIUM","metrics":{...},"drivers":[...],...}
```

Errors answer 400, 404, 409, 422 or 502 with `{ "code", "message", "details" }`.

## Time allocation

| Phase | Time |
|---|---|
| Understanding the requirements | 45 min |
| Domain research | 45 min |
| Architecture | 1 h |
| Coding | 45 min |
| Testing and bug fixes | 45 min |
| Documentation | 1 h |

## Assumptions

Where the brief or the Banking API leaves something open, this is what the code does today. Where
someone else has to decide, their question follows. The score has four parts:

- A: income regularity
- B: income coverage
- C: essential payments consistency
- D: resilience

1. **A booked transaction never changes.** In banking, a transaction is not edited after it
   happens; a correction arrives as a new transaction, such as a refund or a reversal. So a re-sync
   skips IDs already stored, and a changed amount, date or category would keep its old value.

   *Banking API owner: can a fetched transaction come back changed?*

2. **An answer can contain data we did not ask for.** Such mistakes happen, and the wrong data looks
   valid: in March 2026 an app update at Lloyds showed about 448,000 users other customers'
   transactions ([The Register](https://www.theregister.com/2026/03/27/lloyds_app_glitch_turned_transactions/)).
   So we check every answer: each account belongs to the requested user, each transaction to the
   requested account, and each date is inside the requested range. A mismatch fails the sync.

3. **The fields we need are always present.** The OpenAPI spec marks every field as optional, which
   reads as an incomplete spec rather than incomplete data. We treat IDs, dates, amounts, currency
   and type as mandatory, so a missing one fails the sync. The account `balance` has no date, so it
   is not used: part D counts days with a negative balance from 0 € on the window's first day.

   *Banking API owner: which fields are guaranteed, and what date does `balance` refer to?*

4. **Every category code is in the category list.** A transaction whose code is missing has no
   group, so it cannot be scored; today it is skipped and only logged. If this can happen, it needs
   real handling, such as a fallback group or a failed sync.

   *Banking API owner: can a transaction carry a code the list does not have?*

5. **The category list always marks some categories as essential.** We don't decide what is
   essential: the Banking API's category list does (today rent, utilities, groceries, insurance,
   healthcare and public transport). Part C counts which of them the user paid in each of the 6
   months. If the list ever came without an essential category, part C would be 0 for every user: a
   test user would drop from 64 to 39. The sync still stores the data and logs a warning.

   *Banking API owner: does the list always mark some categories as essential?*

6. **A user without essential payments gets few part C points.** Someone who lives with their
   parents pays no rent or utilities, so part C gives them few points, however reliable they are.
   With no essential spending at all, C is 0 and part B gives a neutral 15.

   *Product: how should a user without essential payments be scored?*

7. **The Banking API has no rate limit.** The code does not throttle: a sync fetches every page of
   every account inside one request, 3 accounts at a time, and a 429 answer is only retried, up to 3
   attempts 200 ms apart, before the sync fails with 502. A user with several accounts builds up
   many transactions over time, so a sync could hit a limit if there is one.

   *Banking API owner: what is the rate limit?*

8. **Income is any credit,** as the brief says ("categorized as `income` (or is a credit)"). The
   bank's category code is not checked, so every incoming payment counts as income in part A
   (months with income) and part B (income divided by essential spend). That includes:
   - a transfer between the user's own accounts: for one test user, 900 € moved into savings carry
     code 6540 Savings Transfer, yet count as income, which lifts part B from 1.34× to 1.43× coverage
     (17 to 18 points);
   - a refund from a shop, for example for a damaged order.

   Counting only `income`-category credits would exclude both, as long as the bank codes every
   transfer and refund as something other than income.

   *Banking API owner: does every own-account transfer and refund get a non-income code?*

   *Product: should only `income`-category credits count as income?*

9. **Money from friends or family counts as income.** A transfer from a friend is a credit, so like
   a salary it counts in part A (months with income) and part B (income divided by essential spend).
   Money the user sends to others is not penalised directly: it only lowers the running balance
   (negative-balance days in part D) and adds to the outflow that high-risk spending is measured
   against.

   *Banking API owner: are transfers between people marked?*

   *Product: should money received from or sent to other people count, and how?*

10. **Income regularity counts months, not amounts.** Part A, as the brief defines it, is the share of
    months with at least one credit, so a month with a 5 € credit counts the same as a month with a
    full salary. Comparing each month's income with the salary the customer states, or with their
    usual monthly income, would measure regularity better; a stated salary needs a new input from the
    customer.

    *Product and Data Science: should part A compare monthly income with a stated salary or the user's
    usual income?*

11. **The unfinished `as_of` month counts as a full month,** as the brief says. If the salary
    arrives on 25 November and the report is requested on 24 November, November has no income yet
    but still counts as 1 of the 6 months, so the score comes out lower.

    *Product and Data Science: count that month, leave it out, or pro-rate it?*

12. **A good month is one where credits cover essential spend.** The brief does not define
    `good_months`, so a month with no transactions also counts as good.

    *Product: what is a good month?*

13. **An empty window gets no score.** If the window holds no transactions, for example because the
    user lived abroad for 6 months, the API answers 422 `INSUFFICIENT_DATA` instead of a score. If only
    some months are empty, the score is computed: empty months count as months without income in part
    A, and a driver says "Transactions in only 2/6 months; history may be incomplete".

    *Product: should a mostly empty window be scored, and how?*

14. **The mapping to points is ours.** The brief leaves it open. Part B: 1× coverage gives 15
    points, 2× gives 22, 3× and more give 25, and no essential spend gives a neutral 15. Part D: the
    full negative-balance penalty at 60 days, −1 per late fee up to −5, and the full high-risk
    penalty at 20 % of outflow. All in `scoring.config.ts`.

    *Data Science and Risk: how should the mapping look?*

15. **Merchant names and descriptions are stored, never logged.** A clinic or pharmacy name can
    reveal health data, a special category of personal data under GDPR Art. 9.

    *Compliance: may we store them, and for how long?*

## Intentionally omitted

- **Pre-calculated score and notification.** Today the user has to call a second endpoint after the
  sync to get a score. In production the score would be computed right after each sync and stored,
  and the user told by email or SMS that it is ready, or sent the score directly.
- **Caching.** Every score request recomputes the score from the database, and every sync fetches the
  category list again. A cached score per user, `as_of` and model version, cleared by the next sync,
  and a cached category list would save that work.
- **Rate limiting our own API.** Nothing limits how often a client calls our endpoints, so one client
  could overload the service, or use up the Banking API's limit through us.
- **Alerts.** Traces, logs and metrics can be exported, but nothing alerts when syncs fail or the
  Banking API sends invalid data.

## Decisions and trade-offs

| Decision | Choice | Why within this timebox | Limitation or risk | Production trigger or next step |
|---|---|---|---|---|
| **Sync inside the request** | `POST /sync` fetches every page of every account, 3 accounts at a time, and saves it all in one database transaction before it answers, instead of handing the work to a background job | The simplest way to return the sync summary the brief asks for; queues and scheduled jobs are out of scope | Many accounts, a rate limit, or a Banking API outage make the request slow or make it fail | When users have many accounts or the provider limits requests: a background fetcher job stores transactions within the limit and retries, then a processor scores them; `POST /sync` answers 202 with a job to poll |
| **Full history on every sync** | Every sync reads the whole history again, from 2025-09-01 to today, instead of only what is new | No sync state to track (no last-synced date or cursor), so it is simple and idempotent by design; it also picks up transactions that arrive late | The cost grows with every month of history | When histories get long or the rate limit is strict: incremental sync, new transactions plus a short look-back |
| **Fail closed on bad data** | Every answer is validated (schema, ownership, dates, no duplicate IDs), and one invalid row fails the whole sync with nothing stored, instead of skipping that row | The simplest safe option: no quarantine for bad rows, no half-stored data to clean up, and no score built on data with a row silently missing | One bad row blocks that user's sync until the provider fixes it | When upstream problems become routine: quarantine bad rows, alert, and store the rest |
| **Score on every request** | The score is computed from the stored transactions on each request, instead of being stored | Nothing to store or keep up to date: a 6-month window holds about 170 rows, so computing the score takes milliseconds, and it is never stale | Every request computes the score again, and no score is kept, so there is no history of how a user's score, and their spending habits, changed over time | Store every computed score with its model version, so the history shows whether a user's score went up, down, or stayed the same |
| **In-memory Postgres** | Postgres running inside the process (PGlite), through Knex and Objection, with one module per table, instead of a separate database server | No database server to install or run, which the brief allows, yet the same SQL as a real Postgres | Data is gone after a restart, and PGlite is a single session | Point the connection at a real Postgres; the schema and queries stay the same |

## Top 3 risks before production

1. **Storing sensitive financial data.** We keep every transaction, with its amount, date, merchant
   name and description, and a description can even reveal health data, such as a clinic's name.
   Today nothing decides how long the data is kept, nothing deletes it, and it is not encrypted.
   Before storing real customers' data, we need to check GDPR and the other rules that apply, set a
   retention period, let users have their data deleted, and encrypt it.
2. **No authentication.** The API is open to anyone. Before production it needs authentication, so
   only logged-in users can call it, and each user can see only their own data and score.
3. **Closed accounts are missed.** The Banking API returns the user's current accounts, so an account
   closed before the first sync is never fetched. If that account held the bad history, such as
   overdrafts and late fees, the score comes out better than it should, and a user could close a bad
   account to clean up their score. An account closed after an earlier sync keeps its stored
   history, because we never delete transactions. Before production: ask the Banking API for
   accounts closed in the last 6 months, and flag a score when a previously synced account
   disappears.

## One assumption to validate

**With Product and Data Science: should the unfinished `as_of` month count as a full month?** The
brief puts the `as_of` month plus the five before it in the window, so a report on 1 November counts
November as one of six months, though it holds a single day and no salary yet. The score drops only
because a new month began: one test user goes from 81 HIGH on 31 October to 69 MEDIUM on 1 November,
another from 59 to 40. The options are to score complete months only, to pro-rate the current month,
or to keep it as it is (assumption 11).

## Scoring limitations and potential bias

**Limitations**

- Cash is invisible: money withdrawn and spent in cash never shows up in the score.
- Credit cards and wallets such as PayPal are invisible, because the Banking API returns only
  checking and savings accounts: a user who pays everything by card shows only one bill payment a
  month, so we can't see their essential payments or their high-risk spending.
- Only accounts reachable through the Banking API count: accounts abroad, common for people who live
  in several countries or hold two nationalities, are not seen.

**Potential bias**, measured on the mock data:

| Proxy | Who is disadvantaged | Effect | Next step |
|---|---|---|---|
| Healthcare counts as essential | People who rarely see a doctor | One user scores 64; without healthcare as essential, 67 | Data Science and Compliance: drop it or justify it |
| Months before a newly opened account count as empty | People new to banking, such as new arrivals and students | Each empty month counts as a month without income: about 4 points lost in part A | Product: score only the months since the first transaction |
| A month without a credit counts as a month without income | Freelancers and gig workers paid irregularly | About 4 points lost in part A per month without a credit | Data Science: compare with the user's usual income |
| Government benefits count as income | People living on a pension, child benefit, unemployment benefit or other support | Counted like a salary today | Product: decide whether support counts as income |

The data holds no protected attributes (age, gender, origin), so unfair outcomes cannot be measured
here; that needs Compliance and consented data, and a person should review LOW scores.

## AI usage disclosure

I used Claude Code (Claude Opus 5.5) for the coding and the research. The architectural decisions
are mine.

## Architecture

![Architecture](docs/architecture.png)
