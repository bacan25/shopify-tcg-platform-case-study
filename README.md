# Shopify TCG Platform: case study

[![test](https://github.com/bacan25/shopify-tcg-platform-case-study/actions/workflows/test.yml/badge.svg)](https://github.com/bacan25/shopify-tcg-platform-case-study/actions/workflows/test.yml)

I'm the developer behind the platform that runs [El Rincón del Duelista](https://elrincondelduelista.com), a Yu-Gi-Oh! store in Medellín, Colombia: an embedded Shopify app, the storefront theme, a custom point of sale and the automation around them.

That code belongs to the client and stays private. This repository documents **what I built, how it fits together and the engineering decisions behind it**, plus two small **original code samples** of patterns I use there, with tests and CI.

**Miguel Ángel González** · Shopify / full-stack developer · [LinkedIn](https://www.linkedin.com/in/miguel-angel-gonzalez-76a179168)

---

## At a glance

| | |
|---|---|
| Embedded Shopify app | ~120,000 lines of TypeScript · 42 feature modules · 86 routes · 59 database models · 73 test suites |
| Background work | ~30 scheduled jobs, each with a health check |
| Storefront theme | Liquid, Online Store 2.0 · 400+ commits · CI/CD to develop and production themes |
| Stack | React Router 7 · Prisma · PostgreSQL · Shopify Admin GraphQL · App Proxy · Railway · Slack API · Python |

<img src="docs/images/05-architecture.png" width="520" alt="System architecture: storefront theme and Shopify Admin talk to the Master TCG App on Railway, backed by Postgres and integrations">

```mermaid
flowchart LR
  C[Customers] --> T[Storefront theme<br/>Liquid]
  S[Store team] --> A[Shopify Admin]
  T -- App Proxy --> M[Master TCG App<br/>React Router · Prisma]
  A -- embedded --> M
  M <--> P[(PostgreSQL)]
  M <--> I[MercadoLibre · Slack · Google<br/>JustTCG · YGOPRODeck]
  M -- Admin GraphQL --> SH[(Shopify)]
```

---

## What I built

### 1. Catalog operations app
A new set used to mean 100+ products created by hand. The app imports a full set with market-standard titles and tags, enriches existing products with missing card data, applies bulk pricing rules, generates SEO from templates and manages multi-location inventory. Every action is logged.

<img src="docs/images/02-set-import.png" width="420" alt="Set import: from a card database to Shopify products in one click">

### 2. Safe bulk actions
Any action that can change thousands of products follows **search → dry-run → confirm**. The dry-run computes every change without writing and the server keeps a fingerprint of that plan. On confirm the plan is recomputed: if anything changed in between, it refuses. There's a backup before any bulk write.
→ Original sample: [`samples/safe-bulk-action`](samples/safe-bulk-action)

<img src="docs/images/13-safe-bulk.png" width="420" alt="Search, dry-run, confirm flow with fingerprint check">

### 3. Custom point of sale
An in-store POS inside the same Shopify app instead of a paid POS subscription. PIN login with cashier, supervisor and admin roles; shifts with a cash count by denomination; cash, transfer and mixed payments; tournament entries that register the player at the moment of sale. Every sale becomes a real Shopify order **and** a record in the app's database, and every sync attempt is logged so a failed one can be retried.

<img src="docs/images/01-pos.png" width="420" alt="How a sale flows through the custom POS"> <img src="docs/images/07-cash-count.png" width="420" alt="Closing a shift with a cash count (demo data)">

### 4. Pricing pipeline
A nightly pipeline matches each product to market prices, applies rules (exchange rate, minimum price, margin), backs up and updates Shopify. The hard bug wasn't scraping: the same rarity is written differently by each source. A normalization layer fixed it: 43 of 213 unpriced cards matched in one run.
→ Original sample: [`samples/rarity-normalizer`](samples/rarity-normalizer)

<img src="docs/images/03-pricing.png" width="420" alt="Rarity normalizer and nightly pricing pipeline">

### 5. Storefront theme
Designed for three kinds of player (the competitor, the collector, the local player) with one rule: no page is optimized for one at the others' expense. Live sections read from the app through the App Proxy and **degrade to plain Liquid or hide themselves if the backend is down**. Contrast rules and a rarity color ramp are part of the design system, not decoration.

<img src="docs/images/04-theme.png" width="420" alt="Three player personas and the design rule"> <img src="docs/images/14-graceful-theme.png" width="420" alt="Graceful degradation when the backend is down">

### 6. Operations and reliability
A Slack bot reports sales and alerts on orders, low inventory, launches and SLA breaches. The newest job always runs last so it can't block the proven ones, and a health job audits the heartbeats the others just wrote. Deduplication keeps re-runs from double-posting; every endpoint is off by default and needs its own token.

<img src="docs/images/10-slack-ops.png" width="420" alt="Scheduled job order and cron health check">

### 7. Customer gamification
Visit streaks, a daily quiz, a prize wheel and achievements that become real discount codes. The server decides every outcome behind the App Proxy, and rewards are idempotent (one per shop + customer + milestone), so a page refresh can't mint a second coupon.

<img src="docs/images/11-gamification.png" width="420" alt="Server decides, browser shows; idempotent rewards">

### 8. Operations assistant and AI workflow
The team asks an assistant about the store inside their existing group chat. It stays silent unless addressed, every write goes through a server-side confirmation, and the model never sees credentials. I also use AI coding agents daily, with a project wiki, small reviewable commits and tests in the real admin.

<img src="docs/images/12-ai-assistant.png" width="420" alt="Assistant decision flow"> <img src="docs/images/06-ai-workflow.png" width="420" alt="AI-assisted development loop">

---

## Code samples

Small, dependency-free TypeScript modules written for this repository. They show patterns, not production code.

| Sample | What it shows |
|---|---|
| [`samples/safe-bulk-action`](samples/safe-bulk-action/safe-bulk.ts) | Dry-run with a stable SHA-256 fingerprint of the plan; confirm recomputes and refuses if the catalog changed |
| [`samples/rarity-normalizer`](samples/rarity-normalizer/normalize.ts) | Canonical keys for card rarities across sources; unknown spellings never match |

```bash
npm test   # Node 23.6+, no install needed
```

## Notes
- No client code, customer data, sales figures or credentials are included. Numbers are aggregate counts from the repositories.
- Demo values in images are labeled as such.
