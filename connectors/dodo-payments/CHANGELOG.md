# Changelog

## [0.8.1](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.8.0...dodo-payments-v0.8.1) (2026-12-16)


### Bug Fixes

* **dodo-payments:** name the failing field in REQUEST_VALIDATION_ERROR on Guardian 1.4 ([87a30b3](https://github.com/TundraSoft/tundra-connect/commit/87a30b36f7fb008b71cf8b15df0b7eea8a696181))
* name the failing field in validation errors on Guardian 1.4 ([cedad51](https://github.com/TundraSoft/tundra-connect/commit/cedad518aa33e48ffa7d53d45055bb1062f9c03d))

## [0.8.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.7.0...dodo-payments-v0.8.0) (2026-12-02)


### Features

* **dodo-payments:** add listAllAddons, dispute and settlement fields, typed error getters ([391011a](https://github.com/TundraSoft/tundra-connect/commit/391011a803952cd0a3f7775b51d3fc761fb60253)), closes [#72](https://github.com/TundraSoft/tundra-connect/issues/72)
* **dodo-payments:** listAllAddons, dispute fields, typed error getters across payment connects ([0736c2a](https://github.com/TundraSoft/tundra-connect/commit/0736c2a656c111a10a5882e2e89e2a06888a1256))


### Documentation

* point callers at the fetch transport option instead of _fetch ([ea23a57](https://github.com/TundraSoft/tundra-connect/commit/ea23a57ac03481bf5b488d406d4ebe99c58ccf01)), closes [#73](https://github.com/TundraSoft/tundra-connect/issues/73)

## [0.7.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.6.0...dodo-payments-v0.7.0) (2026-10-21)


### Features

* **dodo-payments:** add add-on support ([7051dee](https://github.com/TundraSoft/tundra-connect/commit/7051dee6783108e750a18776873928f4ba147582))
* **dodo-payments:** add add-on support ([8d803f4](https://github.com/TundraSoft/tundra-connect/commit/8d803f42b5ec76d4d26e5e6f7d4a341343635ff5))

## [0.6.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.5.0...dodo-payments-v0.6.0) (2026-10-08)


### ⚠ BREAKING CHANGES

* **dodo-payments:** a request carrying an unknown field, a number or boolean as a string, or a `customer` with both `customer_id` and contact fields now fails with REQUEST_VALIDATION_ERROR before it is sent.

### Features

* **dodo-payments:** reject unknown fields on every request ([2bdfb5a](https://github.com/TundraSoft/tundra-connect/commit/2bdfb5a50cef174ea28dce5aa29d0074fd92fb81))

## [0.5.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.4.0...dodo-payments-v0.5.0) (2026-10-08)


### Features

* **dodo-payments:** refunds ([50af583](https://github.com/TundraSoft/tundra-connect/commit/50af5837d0756229adaabffb9a9c862273477062))
* **dodo-payments:** refunds ([e384c73](https://github.com/TundraSoft/tundra-connect/commit/e384c73987c9d7d0115263d98f0af28f4c44142c))

## [0.4.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.3.0...dodo-payments-v0.4.0) (2026-10-07)


### Features

* **dodo-payments:** discount codes ([8d96c34](https://github.com/TundraSoft/tundra-connect/commit/8d96c34937ed65854083796093096904ec24d66a))
* **dodo-payments:** discount codes, and stop the auto-pagers skipping page 1 ([46769d5](https://github.com/TundraSoft/tundra-connect/commit/46769d508e0278898df2efc44be070fa5ca1febd))


### Bug Fixes

* **dodo-payments:** stop the auto-pagers skipping page 1 ([c0bb4ce](https://github.com/TundraSoft/tundra-connect/commit/c0bb4ceac9fb36f49e7356fb1cde794b076bc4e7))

## [0.3.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.2.0...dodo-payments-v0.3.0) (2026-10-04)


### ⚠ BREAKING CHANGES

* a timeout or network failure used to surface as a raw RESTlerTimeoutError / RESTlerRequestError and now throws the connect's own error with code TIMEOUT or NETWORK_ERROR (still an instanceof RESTlerError, no longer an instanceof RESTlerTimeoutError / RESTlerRequestError). In gcs and paypal, a timeout or network failure during token exchange is now TIMEOUT / NETWORK_ERROR instead of TOKEN_EXCHANGE_FAILED, and a PayPal token-endpoint 429 under maxRetryWait is now RATE_LIMITED. Branch on `err.code` or `err.transient` instead of RESTler error classes.

### Features

* Cloudflare DNS, SaaS and Turnstile connects, GA4 Measurement Protocol, and transient errors everywhere ([28ded82](https://github.com/TundraSoft/tundra-connect/commit/28ded82331929060100dbb6a0d6c6a3e956ec6a3))
* flag transient failures and wrap transport errors in every connect ([1022f6f](https://github.com/TundraSoft/tundra-connect/commit/1022f6fbc8d21fed752426a63502d1aab8dbbc6e))

## [0.2.0](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.1.1...dodo-payments-v0.2.0) (2026-09-30)


### Features

* **dodo-payments:** products, plan changes, pause/resume and the customer portal ([ec792cc](https://github.com/TundraSoft/tundra-connect/commit/ec792cc434162dc0e106a821f633d8b6f1b72860))
* **dodo-payments:** products, plan changes, pause/resume and the customer portal ([e964471](https://github.com/TundraSoft/tundra-connect/commit/e964471854653cfe9ffd0809b8eb97e2535643bb))


### Documentation

* make every connect README work on JSR and read well in search ([11bc5e6](https://github.com/TundraSoft/tundra-connect/commit/11bc5e6006bfdbc155cce141f63bb080daffa87d))
* make READMEs work on JSR, GitHub and the wiki, and read well in search ([6d142ac](https://github.com/TundraSoft/tundra-connect/commit/6d142aca51f74200bce414c487c91e80bae5b6aa))

## [0.1.1](https://github.com/TundraSoft/tundra-connect/compare/dodo-payments-v0.1.0...dodo-payments-v0.1.1) (2026-09-25)


### Documentation

* make every README example compile on its own ([f9ba1e0](https://github.com/TundraSoft/tundra-connect/commit/f9ba1e05238b4ed7656e768112245c66cdc520ec))
* **multi:** make every README example compile on its own ([ffa3f44](https://github.com/TundraSoft/tundra-connect/commit/ffa3f449ff1a0d3eab3fa4b1b63358d91369eab0))

## 0.1.0 (2026-09-25)


### Features

* **dodo-payments:** add getCustomer and auto-paging, document the flows ([7a42ba9](https://github.com/TundraSoft/tundra-connect/commit/7a42ba97bccdf1795049d413742ee8132a2db719))
* **dodo-payments:** add payments, subscriptions, and webhook verification ([66d49f4](https://github.com/TundraSoft/tundra-connect/commit/66d49f42815dc9e143421b897e02408b57dc4208))
* idempotency keys, retry-after hints, in-class webhook verification, and @tundralibs/crypt + id ([cdd29b8](https://github.com/TundraSoft/tundra-connect/commit/cdd29b82601e6e3ff967991215b0e737b9df80a7))
* **release:** restructure into connectors/ and add 10 new vendor connectors ([aca53ef](https://github.com/TundraSoft/tundra-connect/commit/aca53efba0dfd30bab7cbab480366af35e22f3cc))


### Bug Fixes

* close path-traversal and credential-echo findings, add custody and path-safety tests ([36c0cf3](https://github.com/TundraSoft/tundra-connect/commit/36c0cf356f01e37ce7dd09db19db287da822ac4e))


### Refactoring

* hand rate-limit parsing to RESTler 1.3.0 ([199f214](https://github.com/TundraSoft/tundra-connect/commit/199f2146409c1b8c5b948eef78ab736bb1fa797e))
* move every base64/hex codec onto @std/encoding; sanction crypto.randomUUID ([49fb4fe](https://github.com/TundraSoft/tundra-connect/commit/49fb4fe7d4506ddce76ed9161a1c8eb6a0be3b0d))


### Documentation

* `[@throws](https://github.com/throws)` on the twenty public methods that lacked it. ([36c0cf3](https://github.com/TundraSoft/tundra-connect/commit/36c0cf356f01e37ce7dd09db19db287da822ac4e))
* add JSR descriptions, module docs and full symbol JSDoc ([5278ad5](https://github.com/TundraSoft/tundra-connect/commit/5278ad526482b9ff3cee5a046bdb4a21e74bf860))
* bring rate-limit docs up to date with restler 1.3.1 ([a1116d5](https://github.com/TundraSoft/tundra-connect/commit/a1116d5655c33d3a91edacf72a7adf550b58e78a))
* drop per-connect badges, generate ROADMAP's shipped list, refresh Polymarket/Kalshi READMEs ([2d0c9b3](https://github.com/TundraSoft/tundra-connect/commit/2d0c9b3c186b4153319a71c0119eca8672d8d85e))
