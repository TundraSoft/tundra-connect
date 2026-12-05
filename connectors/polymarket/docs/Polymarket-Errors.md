# Polymarket Errors

`Polymarket` throws `PolymarketError` for invalid configuration, missing
credentials, order-submission outcomes, and vendor responses — see
[errors/Base.ts](../errors/Base.ts) and
[errors/PolymarketErrorCodes.ts](../errors/PolymarketErrorCodes.ts).

```ts
import {
  PolymarketError,
  PolymarketErrorCodes,
} from '@tundraconnect/polymarket/errors';

const error = new PolymarketError('NOT_FOUND');
console.log(error.message);
console.log(PolymarketErrorCodes.NOT_FOUND);
```

## Codes

Neither Gamma nor the CLOB documents a machine-readable vendor error code —
both return a plain `{"error": "..."}` (or occasionally a bare string) body,
so most of these are keyed off the HTTP status alone, plus configuration
and credential-state failures that never come from the wire.

| Code                                 | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CONFIG_MISSING_PRIVATE_KEY`         | A CLOB method was called but `auth`/`auth.privateKey` (or `auth.funder`, for order placement) was never configured.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `CONFIG_INVALID_PRIVATE_KEY`         | `auth.privateKey` isn't 32 bytes of hex, or isn't a valid secp256k1 scalar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `CONFIG_INVALID_SIGNER`              | `auth.signer.address` isn't a valid address.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `SIGNER_FAILED`                      | The injected `auth.signer` rejected, or returned a signature that is malformed or doesn't recover to its `address`.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `CONFIG_INVALID_FUNDER`              | `auth.funder` isn't a valid `0x`-prefixed 20-byte address.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `CONFIG_MISSING_RELAYER_CREDENTIALS` | `split()`/`merge()`/`redeem()`/`getRelayerTransaction()` were called but `auth.relayerApiKey`/`auth.relayerApiKeyAddress` — a credential separate from the CLOB's L2 `apiCredentials` — were never configured.                                                                                                                                                                                                                                                                                                                                |
| `NO_API_CREDENTIALS`                 | An L2-authenticated method was called before `deriveApiCredentials()` ran (or credentials were supplied at construction).                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `ORDER_REJECTED`                     | `submitOrder()`/`submitPrepared()`: the CLOB rejected the order for a reason other than a graceful FAK/FOK no-match or a version mismatch; `detail` carries the vendor's message. Also thrown locally, by every prepare/submit method, for a `GTD` order without `expirationTime` or an invalid `salt`/`nowMs`. The batch methods (`submitOrders()`/`submitPreparedBatch()`) never throw it for a vendor rejection: a rejected order — or every order of a chunk the CLOB refused whole — is a result row with `rejected: true` and `detail`. |
| `ORDER_VERSION_STALE`                | `submitPrepared()`: the order was signed for a protocol version the venue no longer serves. Never resent; prepare a new order. Context: `orderHash`, `preparedVersion`, `currentVersion`.                                                                                                                                                                                                                                                                                                                                                     |
| `ORDER_DUPLICATE`                    | `submitPrepared()`: the CLOB already has this exact order (`INVALID_ORDER_DUPLICATED`); it was not placed again. Context: `orderHash`.                                                                                                                                                                                                                                                                                                                                                                                                        |
| `ORDER_VERSION_MISMATCH_PERSISTED`   | The CLOB reported `order_version_mismatch` again after `submitOrder()`'s one automatic refresh-and-retry. `submitOrders()` does not throw it: a row still mismatched after its one retry is `rejected` with `rejectionCode: 'VERSION_STALE'`.                                                                                                                                                                                                                                                                                                 |
| `INVALID_REQUEST`                    | Gamma/the CLOB/the Relayer returned `400`/`422` — `detail` carries the vendor's error text.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `NOT_FOUND`                          | A `404` response (`getMarketBySlug()` maps this to `null` instead of throwing).                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `INVALID_OPTIONS`                    | Refused locally, before any request: a Data API v2 read with no or two selectors (`getTokens()`, `getResolutions()`), or `getPositions({ user: null })` without a `condition`; `orderAsset()`/`positionMarket()` for a market with a missing or unknown `version` (or, for `orderAsset()`, an unknown outcome or a missing id); `split()`/`merge()`/`redeem()` for a malformed `conditionId`, an amount that is not above zero, or a Protocol V2 redeem with nothing to redeem. `method` and `detail` say which.                              |
| `AUTH_FAILED`                        | A `401` response — shared by Gamma, the CLOB, and the Relayer (e.g. bad/expired `relayerApiKey`).                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `RATE_LIMITED`                       | A `429` response.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `RESPONSE_ERROR`                     | A success response's body failed schema validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `TIMEOUT`                            | No answer from Gamma, the CLOB or the Relayer within the `timeout` (seconds); `timeoutSeconds` says which deadline passed.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `NETWORK_ERROR`                      | The request failed before any response (DNS, TLS or connection failure); the original error is the `cause`.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `SERVICE_UNAVAILABLE`                | A `5xx` response.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `UNKNOWN_ERROR`                      | An unmapped status was returned, or an unknown code was supplied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

`TIMEOUT`, `NETWORK_ERROR`, `RATE_LIMITED` and `SERVICE_UNAVAILABLE` are
**transient**: they mean "no answer yet — try again later". `err.transient`
is `true` for exactly these and `false` for every other code (a definite
refusal, or a misconfiguration that retrying will not fix). The set is also
exported as `POLYMARKET_TRANSIENT_CODES` from
`@tundraconnect/polymarket/errors`.

| Context          | Meaning                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `timeoutSeconds` | Set on `TIMEOUT`: the deadline, in seconds, that passed with no answer (the call's own `timeout`, else the client's `timeout` option). |

`submitOrder()`'s error handling is intentionally NOT the generic
status-code mapping above — a `400` there can mean "FAK/FOK found no
liquidity" (reported via `result.noMatch`, never thrown) or "retry with the
other protocol version" (handled automatically), so only a genuine
rejection reaches `ORDER_REJECTED`. See
[API: submitOrder()](Polymarket-API.md#submitorder--build-sign-submit-one-retry).

The resolved code is also available as a public, readonly `error.code`
property — branch on failure mode without matching against `.message`:

```ts
if (
  error instanceof PolymarketError &&
  error.code === 'ORDER_VERSION_MISMATCH_PERSISTED'
) {
  // ...
}
```

Use `getContextValue()` to read diagnostic metadata. This connect never
places `auth.privateKey`, a derived API secret/passphrase, or any
`POLY_SIGNATURE`/`POLY_PASSPHRASE`/`POLY_API_KEY` header value into an
error's context or message — `_isSensitiveHeader` redacts them the same way
every other connect's vendor-specific auth headers are redacted, so
`error.message`/`error.toJSON()` are always safe to log.

```ts
try {
  await client.submitOrder({
    tokenId,
    side: 'BUY',
    price: 0.55,
    shares: 9,
    orderType: 'FAK',
  });
} catch (error) {
  if (error instanceof PolymarketError) {
    console.log(
      error.code,
      error.getContextValue('status'),
      error.getContextValue('detail'),
    );
  }
}
```

## Socket codes

The WebSocket feeds (`./sockets`) report these through `error` and
`invalid` events rather than by throwing — only a constructor
(`SOCKET_MISSING_CREDENTIALS`) and `connect()` after `close()`
(`SOCKET_CLOSED`) throw. A `fatal: true` error event means the socket has
closed for good.

| Code                          | Meaning                                                                                                                                                                                                                           |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SOCKET_MISSING_CREDENTIALS`  | `PolymarketUserSocket` was constructed without `auth.apiCredentials`.                                                                                                                                                             |
| `SOCKET_AUTH_FAILED`          | PolyBolt refused the credentials (`auth_invalid`/`auth_attempts`, or close 4001). Fatal.                                                                                                                                          |
| `SOCKET_VENUE_ERROR`          | A venue error reply (`INVALID OPERATION`, a PolyBolt error ack). Fatal only for PolyBolt close 4008.                                                                                                                              |
| `SOCKET_SUBSCRIPTION_REFUSED` | PolyBolt refused ONE subscription (`chainlink_key_required` 4010, `provider_required` 4011, `bad_filter`, `bad_channel`). Never fatal; the connection stays up. `context` has `channel`, `venueCode`, `status`, `rid`, `filters`. |
| `SOCKET_INVALID_MESSAGE`      | A known message type failed schema validation (carried by an `invalid` event with the data).                                                                                                                                      |
| `SOCKET_RECONNECT_EXHAUSTED`  | `reconnect.maxAttempts` consecutive attempts failed, or `reconnect: false` and the connection ended.                                                                                                                              |
| `SOCKET_BUFFER_OVERFLOW`      | More than `maxBufferedEvents` events went unread; the socket closed rather than drop any.                                                                                                                                         |
| `SOCKET_UNSUPPORTED_RUNTIME`  | No usable global `WebSocket`; pass a `webSocket` factory.                                                                                                                                                                         |
| `SOCKET_HANDLER_ERROR`        | An unexpected exception while handling a frame or opening a session; reported, not fatal.                                                                                                                                         |
| `SOCKET_IN_USE`               | A second iterator was requested while one is active.                                                                                                                                                                              |
| `SOCKET_CLOSED`               | `connect()` was called on a closed socket.                                                                                                                                                                                        |

## Backing off after a 429

A rate-limited request throws `RATE_LIMITED`. Two context values tell you what to
do next:

| Context             | Meaning                                                                                                                                                                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `retryAfterSeconds` | Seconds the vendor asked you to wait, parsed by RESTler from `Retry-After` (delta seconds or an HTTP-date), `X-RateLimit-Reset-After`, `RateLimit-Reset`, or an epoch-seconds `X-RateLimit-Reset`. `undefined` when the response carried none — never a guess. |
| `retried`           | Set only when `maxRetryWait` is configured: `true` if RESTler already waited once and was throttled again, `false` if it did not wait (the hint exceeded the cap, or there was no hint to wait on).                                                            |

Nothing is retried by default. Opt in with two client options (seconds,
each `0`–`120`):

- **`maxRetryWait`** — when a 429 carries a hint no longer than this,
  RESTler waits that long and retries **once**; otherwise it throws
  `RATE_LIMITED` immediately. `0` disables the retry.
- **`defaultRetryWait`** — the wait used when a 429 carries **no** hint.
  Without it a hintless 429 is never retried: RESTler does not invent a
  delay. Only consulted when `maxRetryWait` is set, and still capped by it.

---

[← Back to Polymarket](../README.md)
