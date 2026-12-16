# Changelog

## [0.3.3](https://github.com/TundraSoft/tundra-connect/compare/telegram-v0.3.2...telegram-v0.3.3) (2026-12-16)


### Bug Fixes

* name the failing field in validation errors on Guardian 1.4 ([cedad51](https://github.com/TundraSoft/tundra-connect/commit/cedad518aa33e48ffa7d53d45055bb1062f9c03d))
* **telegram:** name the failing field in REQUEST_VALIDATION_ERROR on Guardian 1.4 ([239d9ae](https://github.com/TundraSoft/tundra-connect/commit/239d9ae0752f225a57c6bc032772113fad67c2a5))

## [0.3.2](https://github.com/TundraSoft/tundra-connect/compare/telegram-v0.3.1...telegram-v0.3.2) (2026-12-02)


### Documentation

* point callers at the fetch transport option instead of _fetch ([ea23a57](https://github.com/TundraSoft/tundra-connect/commit/ea23a57ac03481bf5b488d406d4ebe99c58ccf01)), closes [#73](https://github.com/TundraSoft/tundra-connect/issues/73)

## [0.3.1](https://github.com/TundraSoft/tundra-connect/compare/telegram-v0.3.0...telegram-v0.3.1) (2026-10-08)


### Bug Fixes

* **telegram:** read any chat type instead of failing the update ([0d3e852](https://github.com/TundraSoft/tundra-connect/commit/0d3e8528bd7eb7ff34c108aabc4f2fcd926bae8b))
* **telegram:** read any chat type instead of failing the update ([12ddab4](https://github.com/TundraSoft/tundra-connect/commit/12ddab4cdeff310bb732b8fff7d35114cfe16f60))

## [0.3.0](https://github.com/TundraSoft/tundra-connect/compare/telegram-v0.2.0...telegram-v0.3.0) (2026-10-07)


### ⚠ BREAKING CHANGES

* **telegram:** sendMessage's request schema is now strict. An unknown field is rejected instead of silently dropped, numbers and booleans are no longer coerced from strings, and reply_markup, reply_parameters and link_preview_options are typed objects instead of Record<string, unknown>.

### Features

* **telegram:** webhook bots — commands, inline keyboards, edits and update parsing ([9ed23d5](https://github.com/TundraSoft/tundra-connect/commit/9ed23d57ee6c16405d05618edb44eaea610eb826))

## [0.2.0](https://github.com/TundraSoft/tundra-connect/compare/telegram-v0.1.1...telegram-v0.2.0) (2026-10-04)


### ⚠ BREAKING CHANGES

* a timeout or network failure used to surface as a raw RESTlerTimeoutError / RESTlerRequestError and now throws the connect's own error with code TIMEOUT or NETWORK_ERROR (still an instanceof RESTlerError, no longer an instanceof RESTlerTimeoutError / RESTlerRequestError). In gcs and paypal, a timeout or network failure during token exchange is now TIMEOUT / NETWORK_ERROR instead of TOKEN_EXCHANGE_FAILED, and a PayPal token-endpoint 429 under maxRetryWait is now RATE_LIMITED. Branch on `err.code` or `err.transient` instead of RESTler error classes.

### Features

* Cloudflare DNS, SaaS and Turnstile connects, GA4 Measurement Protocol, and transient errors everywhere ([28ded82](https://github.com/TundraSoft/tundra-connect/commit/28ded82331929060100dbb6a0d6c6a3e956ec6a3))
* flag transient failures and wrap transport errors in every connect ([1022f6f](https://github.com/TundraSoft/tundra-connect/commit/1022f6fbc8d21fed752426a63502d1aab8dbbc6e))

## [0.1.1](https://github.com/TundraSoft/tundra-connect/compare/telegram-v0.1.0...telegram-v0.1.1) (2026-09-30)


### Documentation

* make every connect README work on JSR and read well in search ([11bc5e6](https://github.com/TundraSoft/tundra-connect/commit/11bc5e6006bfdbc155cce141f63bb080daffa87d))
* make READMEs work on JSR, GitHub and the wiki, and read well in search ([6d142ac](https://github.com/TundraSoft/tundra-connect/commit/6d142aca51f74200bce414c487c91e80bae5b6aa))

## 0.1.0 (2026-09-25)


### Features

* add live vendor testing infra + Cloudflare Workers/browser badge ([f4c060c](https://github.com/TundraSoft/tundra-connect/commit/f4c060c4cb628d4a79c8324000d3537ef992fc55))
* idempotency keys, retry-after hints, in-class webhook verification, and @tundralibs/crypt + id ([cdd29b8](https://github.com/TundraSoft/tundra-connect/commit/cdd29b82601e6e3ff967991215b0e737b9df80a7))
* **release:** restructure into connectors/ and add 10 new vendor connectors ([aca53ef](https://github.com/TundraSoft/tundra-connect/commit/aca53efba0dfd30bab7cbab480366af35e22f3cc))
* rename connects to connectors/, migrate to RESTler 1.1.3/Guardian 1.1.0, harden all connects, add Slack/Razorpay/PayPal ([893393a](https://github.com/TundraSoft/tundra-connect/commit/893393ace0fe0acfdf08c4fa981a1be9eb692e5d))


### Bug Fixes

* close path-traversal and credential-echo findings, add custody and path-safety tests ([36c0cf3](https://github.com/TundraSoft/tundra-connect/commit/36c0cf356f01e37ce7dd09db19db287da822ac4e))
* stop exposing credentials through public getters ([b463446](https://github.com/TundraSoft/tundra-connect/commit/b46344698194fbd792a4fcfea1c6885302814251))
* **stripe,telegram,twilio:** map a 429 without the vendor envelope to RATE_LIMITED ([6570a4c](https://github.com/TundraSoft/tundra-connect/commit/6570a4c310a6c32a37c50ebc580f5c675b17d07e))
* **telegram:** strip baseURL trailing slashes without a backtracking regex ([77ed902](https://github.com/TundraSoft/tundra-connect/commit/77ed9028a2aba4531e5365800f472884b2b19a3f))


### Refactoring

* hand rate-limit parsing to RESTler 1.3.0 ([199f214](https://github.com/TundraSoft/tundra-connect/commit/199f2146409c1b8c5b948eef78ab736bb1fa797e))


### Documentation

* `[@throws](https://github.com/throws)` on the twenty public methods that lacked it. ([36c0cf3](https://github.com/TundraSoft/tundra-connect/commit/36c0cf356f01e37ce7dd09db19db287da822ac4e))
* add JSR descriptions, module docs and full symbol JSDoc ([5278ad5](https://github.com/TundraSoft/tundra-connect/commit/5278ad526482b9ff3cee5a046bdb4a21e74bf860))
* bring rate-limit docs up to date with restler 1.3.1 ([a1116d5](https://github.com/TundraSoft/tundra-connect/commit/a1116d5655c33d3a91edacf72a7adf550b58e78a))
* drop per-connect badges, generate ROADMAP's shipped list, refresh Polymarket/Kalshi READMEs ([2d0c9b3](https://github.com/TundraSoft/tundra-connect/commit/2d0c9b3c186b4153319a71c0119eca8672d8d85e))
