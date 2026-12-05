# Polymarket Sockets

Real-time WebSocket feeds, exported from `@tundraconnect/polymarket/sockets`
(and the package root). They are independent of the REST `Polymarket`
client: importing a socket never loads it.

| Socket                   | Feed                                                                            | Credentials                                                                          |
| ------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `PolymarketMarketSocket` | CLOB market channel: books, level changes, trades, ticks                        | none                                                                                 |
| `PolymarketUserSocket`   | CLOB user channel: your orders and trades                                       | CLOB API credentials                                                                 |
| `PolymarketPriceSocket`  | PolyBolt: Chainlink/Pyth/Binance crypto, equities and forex, TWAPs, top-of-book | CLOB API credentials for reference prices; a Chainlink key for Chainlink-served ones |

```ts
import { PolymarketMarketSocket } from '@tundraconnect/polymarket/sockets';

const socket = new PolymarketMarketSocket({ assetIds: ['<token id>'] });
for await (const event of socket) {
  switch (event.type) {
    case 'book': // full-depth snapshot
    case 'price_change': // every level change
      console.log(event.type, event.venueTimestamp, event.receivedAt);
      break;
    case 'connected':
      if (event.reconnected) console.warn('stale until the next book');
      break;
  }
}
```

## Events

Every socket is an async iterable. Iterating starts the connection
(or call `await socket.connect()` first); breaking out of the loop closes
it. Only one iterator may read a socket at a time.

Each event has a `type`, `receivedAt` (the local clock, read when the frame
arrived and before it was parsed) and, with `includeRaw: true`, `raw` — the
exact frame text. Venue events also carry `data` (Guardian-validated,
camelCased, every venue field kept) and `venueTimestamp` (the venue's own
time for the message, in milliseconds).

| Type               | Socket | `data`                                                                 |
| ------------------ | ------ | ---------------------------------------------------------------------- |
| `book`             | market | `PolymarketBook` — every bid and ask level                             |
| `price_change`     | market | `PolymarketPriceChange` — the changed levels (`size: 0` removes one)   |
| `tick_size_change` | market | `PolymarketTickSizeChange`                                             |
| `last_trade_price` | market | `PolymarketLastTradePrice` — one trade print                           |
| `best_bid_ask`     | market | `PolymarketBestBidAsk`                                                 |
| `new_market`       | market | `PolymarketNewMarket` (sent for every new market)                      |
| `market_resolved`  | market | `PolymarketMarketResolved`                                             |
| `order`            | user   | `PolymarketUserOrder` — placement, update or cancellation              |
| `trade`            | user   | `PolymarketUserTrade` — once per status (MATCHED, MINED, CONFIRMED, …) |
| `price`            | price  | `PolymarketPriceUpdate` — a live point                                 |
| `price_snapshot`   | price  | `PolymarketPriceSnapshot` — the history sent per new subscription      |
| `best_bid_ask`     | price  | `PolymarketPriceBestBidAsk` (`price.polymarket`)                       |
| `subscribed`       | price  | `PolymarketPriceSubscribed` — the ack, with the `provider` served      |

Lifecycle events, on every socket:

| Type           | Meaning                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------- |
| `connected`    | A connection opened and auth + subscriptions were sent. `reconnected: true` after the first. |
| `disconnected` | A connection ended; `reconnectInMs` says when the next attempt runs (absent: none will).     |
| `gap`          | A sequence jumped (`expected`/`received`) or the venue reported dropped frames (`missed`).   |
| `error`        | A venue error reply or a connection problem. `fatal: true` means the socket has closed.      |
| `invalid`      | A known message type that failed validation — delivered with `data` and the reason.          |
| `unknown`      | Valid JSON of a type the socket doesn't model.                                               |

Nothing is sampled, merged or de-duplicated: ten venue messages are ten
events. A batched frame (a JSON array) becomes one event per element.

## Reconnects, gaps and staleness

The sockets reconnect with jittered exponential backoff (1s doubling to 30s
by default; `reconnect: { initialDelayMs, maxDelayMs, maxAttempts,
healthyAfterMs }`, or `reconnect: false`) and resend auth and every current
subscription on each new connection.

The CLOB channels have no sequence numbers, so a `connected` event with
`reconnected: true` is the staleness signal: treat every book as stale until
its next `book` (the venue sends fresh ones on resubscribe), and reconcile
orders and trades over REST after a user-channel reconnect — the channel
does not replay what was missed. PolyBolt numbers each channel's frames;
a jump is a `gap`, and so is a non-zero `dropped` counter.

A server-side close is never fatal unless listed under [Errors](Polymarket-Errors.md)
(PolyBolt's 4001 and 4008): it is an ordinary `disconnected` → reconnect →
`connected` with `reconnected: true`. That covers a maximum connection
lifetime — Polymarket's CLOB WebSocket v2 endpoints
(`wss://ws-subscriptions-clob.polymarket.com/beta/ws/market` and
`/beta/ws/user`, changelog 2026-11-30) close every connection after at most
24 hours. These sockets still default to the documented `/ws/market` and
`/ws/user`, which have no announced cap or sunset; pass `url` to try v2.
The `connected` event's `receivedAt` is when that connection opened, so a
caller that cannot afford the reconnect gap can open a second socket
before the 24 hours run out and switch over once its first `book` arrives.

## Liveness

| Socket | Heartbeat                  | Reconnects when                 |
| ------ | -------------------------- | ------------------------------- |
| market | `PING` every 10s           | no frame (incl. `PONG`) for 30s |
| user   | `PING` every 10s           | no frame for 30s                |
| price  | `{ op: 'ping' }` every 15s | no frame for 45s                |

Override with `heartbeatIntervalMs`, `idleTimeoutMs` and `dataTimeoutMs`.
Every socket also takes `connectTimeoutMs` (abort a handshake that hasn't
completed, default 15000), `maxBufferedEvents` (unread-event cap; overflow
is a fatal error, never a silent drop), `clock`, `signal`, `reconnect` and
`webSocket`.
`dataTimeoutMs` counts data frames only — set it on a chatty market
subscription to catch a connection that answers heartbeats but has stopped
delivering data.

## Subscriptions

| Socket | Add / remove                                                                 |
| ------ | ---------------------------------------------------------------------------- |
| market | `subscribe(assetIds)` / `unsubscribe(assetIds)`                              |
| user   | `subscribe(conditionIds)` / `unsubscribe(conditionIds)` (none: every market) |
| price  | `subscribe(channel, filter)` / `unsubscribe(channel, filter)`                |

All of them work before or while connected; the current set is replayed on
every reconnect. The market socket batches ids 100 per frame; PolyBolt
allows 64 subscriptions per connection.

## Credentials

`PolymarketUserSocket` and `PolymarketPriceSocket` take the same `auth`
object as the REST client and read `auth.apiCredentials` (the CLOB L2 key,
secret and passphrase — derive them once with
`Polymarket.deriveApiCredentials()`). `PolymarketPriceSocket` also reads
`auth.chainlinkApiKey` — see below. Both venues authenticate by sending the
credentials themselves in a frame, so the secret must be held in memory as
plain text; an injected HMAC signer cannot stand in for it on these
channels.

## Runtimes

The sockets use only the global `WebSocket`, so they run on Deno, Bun,
Node 22+, browsers, Cloudflare Workers and a bare `deno_core` with the web
extensions. Pass a `webSocket: (url, { headers }) => WebSocket` factory to
supply your own implementation (a proxy, a test double).

## PolyBolt reference prices

| Channel             | Symbols                                                                                                         | Providers                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `price.crypto`      | `btcusd` `ethusd` `solusd` `xrpusd` `dogeusd` `hypeusd` `bnbusd` `zecusd`                                       | Chainlink, Pyth on six, Binance      |
| `price.crypto.twap` | the same eight, `windowSeconds: 60`                                                                             | Chainlink only                       |
| `price.equity`      | stocks, ETFs, forex (incl. `usdchf` `usdmxn` `usdzar` `usdbrl` `usdnok` `usdsek` `usdtry`), metals, commodities | Chainlink where it serves, else Pyth |
| `price.equity.twap` | `eurusd` `usdjpy`, `windowSeconds: 60`                                                                          | Chainlink                            |

`POLYMARKET_PRICE_SYMBOLS` lists them; any string is accepted, since the
venue adds symbols over time. TWAP subscriptions default to
`windowSeconds: 60`, the only window that carries data.

### Providers and the Chainlink key (2026-11-30)

- **`provider` is required by the venue** on `price.crypto`,
  `price.equity` and both `.twap` channels — a filter without one is
  refused (`provider_required`, 4011). This socket sends
  `provider: 'chainlink'` whenever `filter.provider` is omitted
  (`POLYMARKET_DEFAULT_PRICE_PROVIDER`), which reproduces the old "symbol's
  default" behaviour: a pin the venue cannot serve falls back to the
  symbol's default provider. It is never sent on `price.polymarket`.
- **Values:** `chainlink` | `pyth` | `binance`. Binance serves
  `price.crypto` only; Pyth serves `btcusd` `ethusd` `solusd` `xrpusd`
  `dogeusd` `bnbusd` (a `pyth` pin on `hypeusd`/`zecusd` falls back to
  Chainlink); the TWAPs are Chainlink only.
- **Chainlink key.** Every subscription Chainlink serves — TWAPs
  included, and any pin that falls back to Chainlink — needs a Chainlink
  Data Streams API key: the value labelled "Username" in your credentials
  at app.chain.link, not a Polymarket credential. Pass it as
  `auth.chainlinkApiKey`; it is sent as `chainlink_api_key` in the first
  auth frame of every connection (the venue accepts a key only there, so
  a new key needs a new socket). Binance and Pyth need no Chainlink key
  "for now", per the venue — but every channel needs the CLOB credentials.
- **Refusals are per subscription.** `chainlink_key_required` (4010),
  `provider_required` (4011), `bad_filter` and `bad_channel` leave the
  connection open and every other subscription streaming. They surface as
  a non-fatal `error` event with code `SOCKET_SUBSCRIPTION_REFUSED`, whose
  `error.context` names the subscription: `channel`, `venueCode`,
  `status` (4010/4011), `rid` and `filters` (its wire-form filter). A
  refused subscription stays in `socket.subscriptions` and is requested
  again on every new connection, so the refusal repeats per connection;
  `unsubscribe()` it to stop.
- **Check what was served.** A pin that falls back is acknowledged with
  the provider actually serving it (`subscribed` → `data.provider`) — and
  if that is `chainlink`, the key requirement applies to it.

Observed on 2026-12-05: PolyBolt still served Chainlink subscriptions
without a key and accepted a filter without `provider`. Neither refusal
was being enforced yet, so code for both outcomes.

```ts
import { PolymarketPriceSocket } from '@tundraconnect/polymarket/sockets';

const socket = new PolymarketPriceSocket({
  auth: {
    apiCredentials: { apiKey: '…', secret: '…', passphrase: '…' },
    chainlinkApiKey: '…', // Chainlink Data Streams "Username"
  },
  includeRaw: true,
  subscriptions: [
    // What BTC up/down markets settle on: Chainlink's 60-second TWAP.
    {
      channel: 'price.crypto.twap',
      filter: { symbol: 'btcusd', provider: 'chainlink' },
    },
    { channel: 'price.crypto', filter: { symbol: 'btcusd', provider: 'pyth' } },
    {
      channel: 'price.crypto',
      filter: { symbol: 'btcusd', provider: 'binance' },
    },
    { channel: 'price.equity', filter: { symbol: 'usdbrl', provider: 'pyth' } },
  ],
});
for await (const event of socket) {
  if (
    event.type === 'error' && event.error.code === 'SOCKET_SUBSCRIPTION_REFUSED'
  ) {
    const { channel, venueCode, filters } = event.error.context;
    console.warn('not served:', channel, venueCode, filters); // still connected
  } else if (event.type === 'subscribed') {
    console.log(
      event.data.channel,
      event.data.filters,
      'served by',
      event.data.provider,
    );
  } else if (event.type === 'price' || event.type === 'price_snapshot') {
    // fullAccuracyValue is the exact published decimal (18 places on the TWAPs).
    console.log(event.channel, event.seq, event.data.source, event.raw);
  } else if (event.type === 'gap') {
    console.warn(
      'lost frames on',
      event.stream,
      event.expected,
      event.received,
      event.missed,
    );
  }
}
```

- **Provider pins.** A pin the venue cannot serve falls back to the
  symbol's default; every `subscribed` event names the provider actually
  served — read it rather than assuming the pin held. This socket never
  puts two subscriptions on one channel in the same request, so each ack's
  `filters` is exactly the subscription it confirms, and each refusal's
  `filters` exactly the one refused.
- **`source`** is on every live point and once per snapshot batch. Treat
  the value set as open, and re-read it after every reconnect: a symbol's
  vendor can change between connections.
- **`marketStatus`** (`open` | `closed` | `unknown`, equity channels, since
  2026-10-21) is on every live point and snapshot; absent means not stated.
  A status change without a new price arrives as an update repeating the
  last price and `timestamp` with `isCarriedForward: true` — it is
  delivered like every other frame, never de-duplicated. While a series is
  `closed`, its snapshot carries the closing price even when it is older
  than two minutes. Chainlink's around-the-clock equity products read
  `open` outside exchange hours; a symbol pinned to Pyth follows its
  exchange session.
- **Recording a settlement stream.** Crypto up/down markets settle on
  `price.crypto.twap` (Gamma's `cryptoMarketConfig.twapLookbackSeconds`
  says the window). Every frame becomes one event with `receivedAt`,
  `venueTimestamp`, the envelope's `seq`/`ts`, the exact string
  `fullAccuracyValue`, and with `includeRaw` the frame itself; a `seq` jump
  or a `dropped` counter is a `gap` event — nothing is resynced or filled
  in behind your back. Without a Chainlink key, Gamma's
  `events[0].eventMetadata.priceToBeat` / `finalPrice` (on
  `getMarketBySlug()`) are the keyless official start and end values —
  JSON numbers, so float precision rather than the exact decimal.

The legacy RTDS price topics (`wss://ws-live-data.polymarket.com`,
`crypto_prices` and `crypto_prices_chainlink`) are no longer supported by
this package; PolyBolt replaced them on 2026-09-15.

See [Errors](Polymarket-Errors.md) for the `SOCKET_*` codes and
[Schemas](Polymarket-Schemas.md) for the event payload schemas.

---

[← Back to Polymarket](../README.md)
