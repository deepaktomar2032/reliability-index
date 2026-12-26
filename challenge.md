# Senior Staff Backend Challenge — Thin-File Reliability Index

## Context

You are building a backend service that computes an explainable **Reliability Index** (0–100) for thin-file users by ingesting bank transaction data from an integrated Banking API.

The Banking API is already deployed. Your job is to build a small service that synchronizes transaction data and computes a deterministic score from the locally stored data.

We use this exercise to evaluate:

- Correctness, code cleanliness, and simplicity
- How you identify assumptions and make pragmatic trade-offs
- How you prioritize within a constrained timebox
- How you reason about production risks and the evolution of the system

## Timebox and Scope

**Timebox:** 4 hours, including tests and documentation.

We do not expect a production-complete system. Build the smallest end-to-end solution that implements the required behavior correctly. We prefer simple code, a few high-value tests, and explicit trade-offs over additional infrastructure, abstractions, or features.

The following are acceptable for this exercise:

- A single process and an in-memory store; data does not need to survive a restart
- A small framework or no framework
- A concise README instead of extensive documentation

The following are out of scope:

- Deployment configuration or infrastructure as code
- Authentication or authorization for the service you build
- Queues, scheduled jobs, streaming, or microservices
- Database migrations or production-grade storage
- Implementing the production topics listed in the follow-up discussion section

Record approximately how you allocated the time and what you deliberately left out. A well-explained omission will not be penalized.

**Tech stack:** TypeScript + Node.js (preferred). Kotlin is also accepted. You may choose the libraries and storage approach.

---

## Banking API

```bash
BANKING_API_BASE_URL==https://eegixbtw5a.execute-api.eu-central-1.amazonaws.com/
```

Base URL: `{{BANKING_API_BASE_URL}}`

Authentication: `Authorization: Bearer {{BANKING_API_KEY}}`

### Discovering Users

The Banking API serves multiple test users with different financial profiles. Use the discovery endpoint to find available user IDs:

```bash
curl "{{BANKING_API_BASE_URL}}/"
```

### API Reference

The full API specification is available as an OpenAPI 3.0 document:

`{{BANKING_API_BASE_URL}}/openapi.yaml`

The discovery endpoint (`GET /`) also lists the available endpoints.

---

## What to Build

### Endpoint 1: Sync Transactions

```http
POST /api/users/{userId}/sync
```

Required behavior:

1. Fetch all accounts for the user from the Banking API
2. For each account, fetch all transactions (handle pagination)
3. Store transactions locally (handle duplicates)
4. Return a sync summary

**Example response:**

```json
{
  "user_id": "user_1001",
  "synced_accounts": 2,
  "new_transactions": 168,
  "duplicate_transactions": 0,
  "synced_from": "2025-09-01"
}
```

### Endpoint 2: Reliability Index

```http
GET /api/users/{userId}/reliability?as_of=YYYY-MM-DD
```

Compute the reliability index using only locally stored transactions.

The scoring window contains the calendar month of `as_of` plus the five preceding calendar months. The `as_of` month may be partial, and `as_of` is included.

Example:

```text
as_of=2026-02-20 -> window=2025-09-01 through 2026-02-20
```

Treat all dates as UTC calendar dates. The service must not depend on the machine's local timezone.

Return a non-success response when:

- `as_of` is not a valid calendar date
- The user has not been synchronized
- No completed sync request covers the entire scoring window

You may choose the exact HTTP status and error shape, but document the choice and use it consistently.

**Illustrative response shape:**

```json
{
  "user_id": "user_1001",
  "from": "2026-02-20",
  "currency": "EUR",
  "reliability_index": 64,
  "score_band": "MEDIUM",
  "metrics": {
    "income_regularity": 0.83,
    "income_coverage_ratio": 1.41,
    "essential_payments_consistency": 0.89,
    "good_months": 4,
    "negative_balance_days": 54,
    "late_fee_events": 1
  },
  "drivers": [
    "Income present in 5/6 months",
    "Income covers essential expenses (1.41x)"
  ]
}
```

---

## Scoring Model

Final score = `clamp(A + B + C + D, 0, 100)`

### A) Income Regularity (0–25 points)

```
income_regularity = months_with_income / 6
points = round(income_regularity × 25)
```

A month "has income" if at least one transaction is categorized as `income` (or is a credit).

### B) Income Coverage Ratio (0–25 points)

```
income_coverage_ratio = total_income / total_essential_expenses
```

Map the ratio to points. Document your approach — there is no single correct mapping. Consider diminishing returns above 2x coverage.

### C) Essential Payments Consistency (0–25 points)

```
essential_payments_consistency =
  (# essential category-months present) / (6 × # essential_categories)
```

A "category-month" is present if at least one transaction with that essential category exists in that month. Use the merchant categories dictionary to identify essential categories dynamically.

### D) Resilience Adjustments (−20 to +25 points)

Combine these sub-signals:

| Signal | Range | Description |
|--------|-------|-------------|
| Savings behavior | +0 to +25 | Transactions categorized as `savings` |
| Negative balance days | 0 to −10 | Estimated days with negative running balance |
| Late fee events | 0 to −5 | Transactions categorized as `fees` |
| High-risk spending | 0 to −5 | Proportion of spending in `high_risk` categories |

### Score Bands

| Band | Range |
|------|-------|
| LOW | 0–49 |
| MEDIUM | 50–74 |
| HIGH | 75–100 |

### Drivers

Include a `drivers` array in the response with human-readable explanations of what influenced the score. These help analysts understand the decision.

---

## Constraints and Assumptions

- Build a single service; do not create microservices
- Support EUR only
- No UI is required
- Use only the deterministic model above; no ML is required
- Transaction IDs may be treated as globally unique and immutable
- Sequential re-sync must be idempotent; concurrent sync is out of scope
- The upstream merchant category is authoritative for this exercise

If you discover another ambiguity, make a reasonable assumption, document it, and continue. You may also note what you would clarify with a relevant stakeholder.

---

## Deliverables

1. **Working service** exposing both endpoints.
2. **Focused automated tests** covering highest-risk behavior.
3. **Concise README** containing:
    - Setup and run instructions
    - Example requests
    - Approximate time allocation
    - Assumptions and intentionally omitted work
    - A short decision and trade-off record
    - The three most important risks you would address before production, ranked by priority
    - One assumption you would validate with Product, Data Science, Risk/Compliance, or the Banking API owner
    - Scoring limitations and potential bias considerations
    - AI usage disclosure, if applicable

A useful format for the decision record is:

| Decision | Choice | Why within this timebox | Limitation or risk | Production trigger or next step |
|---|---|---|---|---|

Limit this record to approximately five meaningful decisions. Prioritization is more valuable than an exhaustive list.

Architecture and sequence diagrams are optional. Include a small Mermaid diagram only if it communicates a material decision more clearly than the code and README.

---

## Follow-Up Discussion

The following topics are not required to be implemented. We will select a small number based on your submission rather than expecting prepared answers to every item.

- **Correctness and reconciliation** — Partial syncs, retry behavior, transaction corrections or deletions, concurrency, and drift detection
- **Model evolution and auditability** — Model versioning, historical reproducibility, explanation changes, and safe rollout of a new model
- **Architecture and scale** — How the design should evolve for 10M+ users or billions of transactions, including concrete bottlenecks and change triggers
- **Reliability and operations** — Failure isolation, rate limits, observability, SLOs, incident investigation, rollback, and recovery
- **Data ownership and interfaces** — Boundaries between the Banking API, this service, Data Science/Risk, and downstream consumers
- **Security and privacy** — Secrets, authorization, sensitive financial data, logging, retention, and deletion
- **Bias and fairness** — Problematic proxies, incomplete data, measurement of disparate outcomes, governance, and human review
- **Delivery and influence** — Phased delivery, stakeholder alignment, handling disagreement, and communicating risk to non-technical partners

We are interested in how you frame and prioritize these concerns, not in the number of technologies you can introduce.

---

## How We Assess the Exercise

The submission and follow-up discussion are assessed together:

- Correctness and integration: Complete pagination, deterministic date handling, idempotency, validation, and explicit failure behavior
- Code cleanliness and simplicity: Clear boundaries, cohesive units, useful types, and little accidental complexity
- Testing judgment: Tests target important risks and boundaries rather than maximizing coverage numbers
- Problem framing and prioritization: Requirements are separated from assumptions; scope and risks are deliberately prioritized
- Architecture and evolution: A credible staged evolution with clear data ownership, compatibility, and change triggers
- Reliability, security, and operability: Practical thinking about recovery, reconciliation, observability, sensitive data, and safe rollout
- Domain and model judgment: Explainability, auditability, data quality, model limitations, and fairness are addressed thoughtfully
- Communication and technical leadership: Decisions and trade-offs are clear, defensible, and understandable to different stakeholders

Correctness, code clarity, and strategic judgment are independent expectations. A strong result in one does not compensate for a serious gap in another.

We do not reward the amount of code, framework sophistication, speculative abstractions, cloud infrastructure, diagram count, or work beyond the stated timebox.

Use of AI is explicitly permitted. Please document where and how you used it, and be prepared to explain and modify the submitted solution during the live coding session.
