# 🗺️ Roadmap

Tundra Connect is meant to be a launchpad for shipping apps fast — typed,
tested clients for the vendor APIs developers reach for most often.

This file has two halves. **Shipped** is generated from
`.github/workspace-meta.json` by `.github/scripts/workspace.ts` — never
hand-edit it; run `deno task workspace:sync`. Everything after it is a
hand-written backlog of **candidates**: nothing there is committed or
scheduled. Open a
[feature request](https://github.com/TundraSoft/tundra-connect/issues/new/choose)
if you'd like to champion one.

## ✅ Shipped

<!-- workspace:shipped:start -->

42 connects are implemented today:

- **[Affonso](connectors/affonso/README.md)** — Typed Affonso affiliate-marketing API client: manage affiliates, referrals, commissions, bonuses, payouts and coupons, track clicks, signups and conversions server-side, sign affiliates into the portal, and verify webhook signatures.
- **[Algolia](connectors/algolia/README.md)** — Typed Algolia Search client: search, save, fetch, delete and browse index records, and wait for indexing tasks to finish.
- **[AviationWeather](connectors/aviationweather/README.md)** — Typed aviationweather.gov Data API client for Deno, Bun, Node.js and Cloudflare Workers: METAR and SPECI observations, TAFs and the bulk METAR cache, with raw report text and the exact remark T-group temperatures.
- **[AzureBlob](connectors/azure-blob/README.md)** — Typed Azure Blob Storage client with Shared Key or SAS auth: upload, download, list, inspect and delete blobs, including streamed block uploads and downloads for large files.
- **[Binance](connectors/binance/README.md)** — Typed Binance.com spot market-data streams for Deno, Bun, Node.js, browsers and Cloudflare Workers: raw trades, best bid/ask and full-depth order-book diffs over WebSocket, with reconnects and gap detection.
- **[CloudflareDNS](connectors/cloudflare-dns/README.md)** — Typed Cloudflare DNS client: list, create, update, replace, delete and batch-edit DNS records in a zone, export the zone as BIND, and look up zones by name.
- **[CloudflareEmail](connectors/cloudflare-email/README.md)** — Typed Cloudflare Email Sending client: send transactional email with attachments, validated locally before the request is made.
- **[CloudflareKV](connectors/cloudflare-kv/README.md)** — Typed Cloudflare Workers KV REST client for Deno, Bun, Node.js and Cloudflare Workers: namespaces, keys, values with metadata and expiry, and auto-split bulk writes, deletes and reads, with limit checks and retries.
- **[CloudflareSaaS](connectors/cloudflare-saas/README.md)** — Typed Cloudflare for SaaS client: create, list, inspect, update and delete custom hostnames with their TLS and ownership validation state, manage the fallback origin, and read the hostname quota.
- **[CloudflareTurnstile](connectors/cloudflare-turnstile/README.md)** — Typed Cloudflare Turnstile client: verify a widget token server-side with siteverify, with hostname and action checks, a hard per-call deadline, and failed challenges as answers instead of errors.
- **[CoinGecko](connectors/coingecko/README.md)** — Typed CoinGecko client for the demo and pro tiers: coin prices, market data and the full coin list.
- **[Deribit](connectors/deribit/README.md)** — Typed Deribit API client for Deno, Bun, Node.js, browsers and Cloudflare Workers: option-chain discovery, book summaries and historical trades over REST, plus a JSON-RPC WebSocket feed of trades, order books with change_id gap detection, tickers with mark IV and greeks, DVOL, price indices and option mark prices.
- **[Discord](connectors/discord/README.md)** — Typed Discord client: post messages through a webhook or a bot token, and verify Ed25519-signed interaction webhooks.
- **[DodoPayments](connectors/dodo-payments/README.md)** — Typed Dodo Payments client: create, verify and refund payments, manage subscriptions and plan changes, sync products and discount codes, open the customer portal, and verify Standard Webhooks signatures.
- **[EIA](connectors/eia/README.md)** — Typed U.S. EIA Open Data API v2 client for Deno, Bun, Node.js, browsers and Cloudflare Workers: any route and facet, auto-pagination past the 5,000-row limit, and helpers for WTI/Brent spot prices and Weekly Petroleum Status Report stocks.
- **[GCS](connectors/gcs/README.md)** — Typed Google Cloud Storage client with bearer or service-account auth: upload, download, list, inspect and delete objects, including resumable streamed uploads for large files.
- **[Gitea](connectors/gitea/README.md)** — Typed Gitea and Forgejo API client, Codeberg included: create, read, update, label and comment on issues, open and merge pull requests, read repositories, manage repository webhooks, and verify and parse webhook deliveries.
- **[GitHub](connectors/github/README.md)** — Typed GitHub REST API client: create, read, update, label and comment on issues, open and merge pull requests, read repositories, manage repository webhooks, and verify and parse webhook deliveries.
- **[GitLab](connectors/gitlab/README.md)** — Typed GitLab REST API client for gitlab.com and self-managed servers: create, read, update, label and comment on issues, open and merge merge requests, read projects, manage project webhooks, and verify and parse webhook deliveries.
- **[GoogleAnalytics](connectors/google-analytics/README.md)** — Typed Google Analytics 4 Measurement Protocol client: send server-side events and validate them against the debug endpoint, with GA4's event, parameter and user-property limits checked before the request is made.
- **[GoogleCertificateManager](connectors/google-certificate-manager/README.md)** — Typed Google Cloud Certificate Manager client: create, read, list and delete managed TLS certificates and certificate map entries, poll long-running operations, with service-account auth on Workers, Deno, Bun and Node.
- **[GoogleWebRisk](connectors/google-web-risk/README.md)** — Typed Google Web Risk client: check a URL against Google's malware, phishing and unwanted-software lists with the Lookup API's uris:search, under a hard per-call deadline.
- **[Kalshi](connectors/kalshi/README.md)** — Typed Kalshi client: public market data, plus RSA-PSS-signed trading — balance, positions, fills and orders; place, amend and cancel orders — and a signed real-time WebSocket feed for order books, trades, fills and order updates.
- **[ntfy](connectors/ntfy/README.md)** — Typed ntfy.sh client for publishing push notifications to a topic.
- **[OpenMeteo](connectors/open-meteo/README.md)** — Typed Open-Meteo weather client for Deno, Bun, Node.js, browsers and Cloudflare Workers: Forecast, Ensemble (every member), Previous Runs, Historical Forecast, Single Runs and archive APIs, with explicit model choice (GFS, HRRR, ECMWF IFS, ICON, ...) and any variable by name.
- **[OpenExchange](connectors/openexchange/README.md)** — Typed Open Exchange Rates client: latest and historical rates, time series, currency conversion, OHLC data and account usage.
- **[OpenWeatherMap](connectors/openweathermap/README.md)** — Typed OpenWeatherMap client: current weather and 5-day / 3-hour forecasts by city name or coordinates.
- **[Paddle](connectors/paddle/README.md)** — Typed Paddle Billing client: products, prices, discounts, customers, checkout transactions and invoices, subscription changes, cancel and pause, refunds, customer portal links, events, and Paddle-Signature webhook verification.
- **[PayPal](connectors/paypal/README.md)** — Typed PayPal client for Orders v2: create, fetch, capture and refund, with automatic OAuth2 tokens, idempotency keys and webhook verification.
- **[Polymarket](connectors/polymarket/README.md)** — Typed Polymarket client: Gamma market discovery, CLOB trading with secp256k1/EIP-712 order signing, Data API v2 positions, activity, tokens and resolutions, fee estimates, gasless split/merge/redeem, and WebSocket feeds for order books, your orders and PolyBolt reference prices and TWAPs.
- **[Pyth](connectors/pyth/README.md)** — Typed Pyth Pro (Pyth Lazer) price stream for Deno, Bun, Node.js, browsers and Cloudflare Workers: all redundant WebSocket endpoints at once, merged into one validated stream with per-endpoint health and gap detection.
- **[Razorpay](connectors/razorpay/README.md)** — Typed Razorpay client: create and fetch orders; capture, fetch and list payments; create payment links; and verify webhook signatures.
- **[Resend](connectors/resend/README.md)** — Typed Resend client: send single and batch transactional email with idempotency keys, retrieve delivery status, reschedule or cancel scheduled email, and verify Svix-signed webhooks.
- **[S3](connectors/s3/README.md)** — Typed S3 client with SigV4 signing for AWS S3, Cloudflare R2, MinIO and DigitalOcean Spaces: object CRUD and listing, plus streamed multipart uploads and downloads.
- **[SendGrid](connectors/sendgrid/README.md)** — Typed Twilio SendGrid client: send transactional email, inspect API-key scopes, and verify ECDSA-signed event webhooks.
- **[Sentry](connectors/sentry/README.md)** — Typed Sentry API client: list projects; list, fetch and update issues; read issue events; and create releases.
- **[Slack](connectors/slack/README.md)** — Typed Slack Web API client: post, update and delete messages, list channels and read history, look up users, and verify request signatures, or post through an Incoming Webhook URL.
- **[Stripe](connectors/stripe/README.md)** — Typed Stripe client: create and retrieve PaymentIntents and create customers, with idempotency keys and webhook signature verification.
- **[Telegram](connectors/telegram/README.md)** — Typed Telegram Bot API client for webhook bots: send, edit and delete messages with inline keyboards, answer callback queries, manage the webhook and command menu, and verify and parse webhook updates and commands.
- **[Twilio](connectors/twilio/README.md)** — Typed Twilio client: send SMS/MMS; place, list, update and delete voice calls; and verify webhook signatures.
- **[UpstashRedis](connectors/upstash-redis/README.md)** — Typed Upstash Redis REST client: string, hash and list commands, TTLs, counters and pipelining over plain HTTPS — no TCP connection needed.
- **[URLhaus](connectors/urlhaus/README.md)** — Typed URLhaus (abuse.ch) client: look up URLs, hosts and payloads in the malware-URL database, with not-listed results instead of errors and a hard per-call deadline.

<!-- workspace:shipped:end -->

## Candidates

### Crypto exchanges

- **Binance** — REST market data, account/order endpoints and the user-data
  stream (the spot market-data WebSocket streams have shipped)
- **Coinbase** — market data, account/order endpoints
- **Kraken** — market data, account/order endpoints
- **Bybit** — market data, account/order endpoints

### Payments

Popular processors developers reach for when shipping an app fast:

- **Lemon Squeezy** — merchant-of-record billing for indie SaaS (handles
  tax/VAT), minimal setup
- **Skydo** — cross-border business payments; **blocked pending accessible
  API documentation or vendor access** (the current docs site requires
  login)

### Infrastructure / dev tools

- **Docker Engine API** — container/image management over the Docker
  socket (`/var/run/docker.sock` or TCP), not a plain HTTPS vendor API. This
  is the one connect expected to break the "Web-API-only" runtime goal below
  — Unix-socket transport needs `Deno.connect({ transport: 'unix' })` /
  Node's `http.request({ socketPath })`, neither of which exist in a browser
  or Cloudflare Workers. Scope it to Deno/Bun/Node only and call that out
  explicitly in its README.

## Covered without a separate connect

Some vendors need no connect of their own because an existing one already
speaks their API:

- **DigitalOcean Spaces**, **Cloudflare R2**, **MinIO** — S3-API-compatible,
  supported today through the [`s3`](connectors/s3/README.md) connect's
  custom-endpoint option (same REST API, same SigV4 signing). See its README
  for the exact `baseURL`/`region`/`forcePathStyle` configuration.

## Not planned

- **Bitbucket** — Atlassian removed Bitbucket's issue tracker in August 2026, and
  its API now answers 410, so it cannot offer the issue methods the
  [`github`](connectors/github/README.md), [`gitlab`](connectors/gitlab/README.md)
  and [`gitea`](connectors/gitea/README.md) connects share.
- **Surepass** (KYC verification) — removed. Its former docs URL redirects
  into a console/login flow and the public API reference could not be
  reached. Re-add only when vendor documentation or access is available.

## Documentation gate

An integration is not implementation-ready until its public API reference,
authentication model, request/response shapes, and sandbox/test path are
available to us. Current quick-pass results:

- **Blocked:** Skydo. The public docs URL currently redirects to a login
  page, so endpoint and authentication details cannot be verified.

## Design goals for new connects

- Cross-runtime by default (Deno, Bun, Node; Web-API-only so Cloudflare
  Workers and browsers work too). **Docker Engine** is the sanctioned
  exception — its Unix-socket transport is Deno/Bun/Node only; state that
  limitation explicitly in the connect's README rather than silently
  dropping Workers/browser support elsewhere.
- Typed request/response via `@guardian`.
- Prefer live testing against documented vendor sandboxes; use mocked transport
  or fixtures where live testing is unavailable.

See [CONVENTIONS.md](CONVENTIONS.md) for the required connect layout.
