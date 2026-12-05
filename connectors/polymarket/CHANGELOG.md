# Changelog

## [0.5.0](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.4.2...polymarket-v0.5.0) (2026-12-05)


### Features

* **polymarket:** PolyBolt provider pins and refusals, positions snapshot, clarifications, event metadata ([d1133fd](https://github.com/TundraSoft/tundra-connect/commit/d1133fd5749adc763501978a86a40761313ed244))
* **polymarket:** PolyBolt provider pins, Binance, Chainlink key and typed subscription refusals ([93b4afa](https://github.com/TundraSoft/tundra-connect/commit/93b4afa50f9f85396aa20e9358b013f6a9177ad0))
* **polymarket:** positions snapshot, market clarifications, Gamma event metadata and UMA resolution state ([4315244](https://github.com/TundraSoft/tundra-connect/commit/43152442b031bb00c9151d207db71f01de222d80))


### Bug Fixes

* **polymarket:** accept "" for optional market-channel numbers instead of marking books invalid ([aa134b0](https://github.com/TundraSoft/tundra-connect/commit/aa134b003a0ec6dbc600c564c7b5e282b0206339))

## [0.4.2](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.4.1...polymarket-v0.4.2) (2026-12-03)


### Bug Fixes

* **polymarket:** live up/down markets are now Protocol V2 ([075c31f](https://github.com/TundraSoft/tundra-connect/commit/075c31f5e3f7b621c1a41fda611f37246b651e5a))


### Documentation

* **polymarket:** unfiltered getMarkets now returns v2 markets too ([6e7dd9b](https://github.com/TundraSoft/tundra-connect/commit/6e7dd9b3047db3df57ef71548db1ea41209cff2c))

## [0.4.1](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.4.0...polymarket-v0.4.1) (2026-12-02)


### Documentation

* point callers at the fetch transport option instead of _fetch ([ea23a57](https://github.com/TundraSoft/tundra-connect/commit/ea23a57ac03481bf5b488d406d4ebe99c58ccf01)), closes [#73](https://github.com/TundraSoft/tundra-connect/issues/73)

## [0.4.0](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.3.1...polymarket-v0.4.0) (2026-11-12)


### ⚠ BREAKING CHANGES

* **polymarket:** getPositions() returns `{ data, pagination }` instead of an array, takes v2 options (`condition`, `status`, `cursor`, `filterType`/ `filterAmount`, ...) instead of `market`/`offset`/`sizeThreshold`/ `redeemable`/`mergeable`, and its rows use the v2 field names. getPortfolioValue() takes `condition` instead of `market`. DataPositionListSchemaObject and DataValueListSchemaObject are replaced by DataPositionsPageSchemaObject and DataValueSchemaObject. PolymarketLiveDataSocket, PolymarketLiveDataPrice(SchemaObject) and POLYMARKET_LIVE_DATA_WS_URL are removed. PolymarketPriceSocket now emits `subscribed` events and sends a `rid` on every subscribe request.

### Features

* **polymarket:** move to Data API v2, drop legacy RTDS prices, type PolyBolt and Gamma updates ([6a72924](https://github.com/TundraSoft/tundra-connect/commit/6a729242b4bf203ffe49d72f660a410e732842c2))
* **polymarket:** refresh the CLOB's cached balance with refreshBalance() ([8dc8672](https://github.com/TundraSoft/tundra-connect/commit/8dc86729d058142d3f279da20276c7b9e11957d8))
* **polymarket:** sign orders for Protocol V2 markets on ExchangeV3 ([fb79bdb](https://github.com/TundraSoft/tundra-connect/commit/fb79bdb62bb48b7f4d150f6d615edd4d5d2a81fd))
* **polymarket:** split, merge and redeem Protocol V2 positions through the Router ([7236f3f](https://github.com/TundraSoft/tundra-connect/commit/7236f3f239188f7364caccf31b30df5cd6ffe5f8))


### Bug Fixes

* **polymarket:** accept up/down markets with no TWAP lookback ([8f8317f](https://github.com/TundraSoft/tundra-connect/commit/8f8317f84946575baaeb1061650c6118c55241d6))
* **polymarket:** report an unknown order from getOrder as NOT_FOUND ([e961e1d](https://github.com/TundraSoft/tundra-connect/commit/e961e1d664088b59d455a3d5162ad6298164aa03))
* **polymarket:** report bad split/merge/redeem input as INVALID_OPTIONS ([537636f](https://github.com/TundraSoft/tundra-connect/commit/537636f5ec9df200d7f54d3146eb8bc477b96a6d))


### Documentation

* **polymarket:** correct the redeem example, batch errors and V2 migration notes ([b83ca9a](https://github.com/TundraSoft/tundra-connect/commit/b83ca9ab4481d776f7cfc9e045aa82a3a5cf6bed))
* **polymarket:** say Gamma already lists Protocol V2 crypto markets ([07ffb4e](https://github.com/TundraSoft/tundra-connect/commit/07ffb4e9f2484bef63fcc8e1cc98a315665b2471))

## [0.3.1](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.3.0...polymarket-v0.3.1) (2026-10-19)


### Documentation

* **polymarket:** list getOrder and prepareOrder/submitPrepared in the overview, and every socket option ([45c6d9f](https://github.com/TundraSoft/tundra-connect/commit/45c6d9f4c9f62464bf19b2a0cdc3b66bb05408b1))

## [0.3.0](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.2.0...polymarket-v0.3.0) (2026-10-19)


### Features

* **polymarket:** accept a caller-supplied signer and HMAC ([4ad1c5e](https://github.com/TundraSoft/tundra-connect/commit/4ad1c5e07cbf1dc376a9ed6e7400fa7a975963ca))
* **polymarket:** add WebSocket feeds as a ./sockets export ([7188866](https://github.com/TundraSoft/tundra-connect/commit/718886617ff3da0248c3ee8aeccc3d30d2c5dfb6))
* **polymarket:** prepare an order separately from submitting it ([d62efab](https://github.com/TundraSoft/tundra-connect/commit/d62efab6851fcb2dbc047bbd4cc0edba7bdf9922))


### Bug Fixes

* **polymarket:** read the CLOB's `{ error }` rejection body as errorMsg ([6cdc128](https://github.com/TundraSoft/tundra-connect/commit/6cdc1288aec9a7d98b6d96de9e25301aea33b176))

## [0.2.0](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.1.1...polymarket-v0.2.0) (2026-10-04)


### ⚠ BREAKING CHANGES

* a timeout or network failure used to surface as a raw RESTlerTimeoutError / RESTlerRequestError and now throws the connect's own error with code TIMEOUT or NETWORK_ERROR (still an instanceof RESTlerError, no longer an instanceof RESTlerTimeoutError / RESTlerRequestError). In gcs and paypal, a timeout or network failure during token exchange is now TIMEOUT / NETWORK_ERROR instead of TOKEN_EXCHANGE_FAILED, and a PayPal token-endpoint 429 under maxRetryWait is now RATE_LIMITED. Branch on `err.code` or `err.transient` instead of RESTler error classes.

### Features

* Cloudflare DNS, SaaS and Turnstile connects, GA4 Measurement Protocol, and transient errors everywhere ([28ded82](https://github.com/TundraSoft/tundra-connect/commit/28ded82331929060100dbb6a0d6c6a3e956ec6a3))
* flag transient failures and wrap transport errors in every connect ([1022f6f](https://github.com/TundraSoft/tundra-connect/commit/1022f6fbc8d21fed752426a63502d1aab8dbbc6e))

## [0.1.1](https://github.com/TundraSoft/tundra-connect/compare/polymarket-v0.1.0...polymarket-v0.1.1) (2026-09-30)


### Documentation

* make every connect README work on JSR and read well in search ([11bc5e6](https://github.com/TundraSoft/tundra-connect/commit/11bc5e6006bfdbc155cce141f63bb080daffa87d))
* make READMEs work on JSR, GitHub and the wiki, and read well in search ([6d142ac](https://github.com/TundraSoft/tundra-connect/commit/6d142aca51f74200bce414c487c91e80bae5b6aa))

## 0.1.0 (2026-09-25)


### Features

* add Kalshi and Polymarket connectors ([8e779f8](https://github.com/TundraSoft/tundra-connect/commit/8e779f88fe9a862cfe898a80e907a38ee11729f7))
* export the public option, auth and schema types entrypoints reference ([cbcfb43](https://github.com/TundraSoft/tundra-connect/commit/cbcfb43e45d1b8a6ea90a9d64d3b24b1c04fa432))
* idempotency keys, retry-after hints, in-class webhook verification, and @tundralibs/crypt + id ([cdd29b8](https://github.com/TundraSoft/tundra-connect/commit/cdd29b82601e6e3ff967991215b0e737b9df80a7))
* **polymarket,kalshi:** portfolio reads, order book and cancel-all parity ([0d8fbd3](https://github.com/TundraSoft/tundra-connect/commit/0d8fbd309a19b6cb3b40b6929458861a97af35af))
* **release:** restructure into connectors/ and add 10 new vendor connectors ([aca53ef](https://github.com/TundraSoft/tundra-connect/commit/aca53efba0dfd30bab7cbab480366af35e22f3cc))


### Bug Fixes

* close path-traversal and credential-echo findings, add custody and path-safety tests ([36c0cf3](https://github.com/TundraSoft/tundra-connect/commit/36c0cf356f01e37ce7dd09db19db287da822ac4e))
* **polymarket:** name the action when order() receives one it does not know ([902d4ef](https://github.com/TundraSoft/tundra-connect/commit/902d4efe861af5911fb16ff0fb3e9a1b2ae7aaaf))


### Refactoring

* hand rate-limit parsing to RESTler 1.3.0 ([199f214](https://github.com/TundraSoft/tundra-connect/commit/199f2146409c1b8c5b948eef78ab736bb1fa797e))
* move every base64/hex codec onto @std/encoding; sanction crypto.randomUUID ([49fb4fe](https://github.com/TundraSoft/tundra-connect/commit/49fb4fe7d4506ddce76ed9161a1c8eb6a0be3b0d))


### Documentation

* `[@throws](https://github.com/throws)` on the twenty public methods that lacked it. ([36c0cf3](https://github.com/TundraSoft/tundra-connect/commit/36c0cf356f01e37ce7dd09db19db287da822ac4e))
* add JSR descriptions, module docs and full symbol JSDoc ([5278ad5](https://github.com/TundraSoft/tundra-connect/commit/5278ad526482b9ff3cee5a046bdb4a21e74bf860))
* bring rate-limit docs up to date with restler 1.3.1 ([a1116d5](https://github.com/TundraSoft/tundra-connect/commit/a1116d5655c33d3a91edacf72a7adf550b58e78a))
* drop per-connect badges, generate ROADMAP's shipped list, refresh Polymarket/Kalshi READMEs ([2d0c9b3](https://github.com/TundraSoft/tundra-connect/commit/2d0c9b3c186b4153319a71c0119eca8672d8d85e))
