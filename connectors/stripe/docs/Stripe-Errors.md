# Stripe Errors

Stripe throws `StripeError` for invalid configuration, local request
validation failures, documented vendor responses, and malformed payloads.

```ts
import { StripeError, StripeErrorCodes } from '@tundraconnect/stripe/errors';

const error = new StripeError('CARD_DECLINED', {
  vendorMessage: 'Your card was declined.',
});
console.log(error.message);
console.log(StripeErrorCodes.CARD_DECLINED);
```

## Vendor error mapping

Stripe's error envelope is `{ error: { type, code, message, param, ... } }`.
`error.type` is a closed, 4-value documented enum (`api_error`,
`card_error`, `idempotency_error`, `invalid_request_error`) — too coarse to
dispatch on directly (every declined card is `card_error`, regardless of
why). This connect instead keys primarily off the **HTTP status**,
refining with `error.code` when Stripe supplies one of the documented
values it recognises. `error.code` is checked first (more specific);
the HTTP status is the fallback.

## Codes

| Code                        | Meaning                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `CONFIG_INVALID_SECRET_KEY` | `auth` is missing, isn't `type: 'BASIC'`, or its `username` (the secret key) is empty or doesn't start with `sk_`/`rk_`. |
| `INVALID_REQUEST`           | Request options failed local Guardian validation.                                                                        |
| `RESPONSE_ERROR`            | The response body (success or error) failed schema validation.                                                           |
| `SERVICE_UNAVAILABLE`       | A 5xx response, or an error body that failed to parse at all.                                                            |
| `TIMEOUT`                   | Stripe did not answer within the client `timeout` (`timeoutSeconds` in context).                                         |
| `NETWORK_ERROR`             | `fetch` failed before any response (DNS, TLS, connection reset); the transport error is the `cause`.                     |
| `AUTHENTICATION_ERROR`      | Status 401, no more specific `error.code` — invalid/revoked key.                                                         |
| `PERMISSION_ERROR`          | Status 403 — the key lacks permission for this request.                                                                  |
| `RESOURCE_MISSING`          | Status 404, or `error.code = resource_missing`.                                                                          |
| `IDEMPOTENCY_ERROR`         | Status 409 — conflicting idempotency key reuse.                                                                          |
| `RATE_LIMITED`              | Status 429, or `error.code = rate_limit`.                                                                                |
| `CARD_ERROR`                | Status 402, no more specific `error.code`.                                                                               |
| `INVALID_REQUEST_ERROR`     | Status 400, no more specific `error.code`.                                                                               |
| `CARD_DECLINED`             | `error.code = card_declined`.                                                                                            |
| `PARAMETER_MISSING`         | `error.code = parameter_missing`.                                                                                        |
| `PARAMETER_INVALID_EMPTY`   | `error.code = parameter_invalid_empty`.                                                                                  |
| `EXPIRED_CARD`              | `error.code = expired_card`.                                                                                             |
| `INCORRECT_CVC`             | `error.code = incorrect_cvc`.                                                                                            |
| `INCORRECT_NUMBER`          | `error.code = incorrect_number`.                                                                                         |
| `PROCESSING_ERROR`          | `error.code = processing_error`.                                                                                         |
| `API_KEY_EXPIRED`           | `error.code = api_key_expired`.                                                                                          |
| `AUTHENTICATION_REQUIRED`   | `error.code = authentication_required` (e.g. 3D Secure needed).                                                          |
| `UNKNOWN_ERROR`             | An unknown constructor code was supplied.                                                                                |

The resolved code is also available as a public, readonly `error.code`
property — branch on failure mode without matching against `.message`:

```ts
if (error instanceof StripeError && error.code === 'CARD_DECLINED') {
  // ...
}
```

Use `getContextValue()` to read diagnostic metadata such as `vendor`,
`status`, `vendorType`, `vendorCode`, `vendorMessage`, `param`,
`declineCode`, or `docUrl` (Stripe's
[error-codes reference](https://docs.stripe.com/error-codes) URL, when the
vendor supplies one).

## Typed getters

Besides `code` and `transient`, every `StripeError` has two typed getters, so you
don't have to read untyped context:

| Getter       | Type                  | Value                                                                                                                                    |
| ------------ | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `vendorCode` | `string \| undefined` | Stripe's `error.code`, such as `card_declined` (the `vendorCode` context key). `undefined` when there was no vendor response or no code. |
| `status`     | `number \| undefined` | The HTTP status, or `undefined` for a timeout, network failure or local validation.                                                      |

Branch on `code`; use `vendorCode` for logging or a vendor-specific case.
Every payment connect has the same two getters.

## Transient failures

`TIMEOUT`, `NETWORK_ERROR`, `SERVICE_UNAVAILABLE` and `RATE_LIMITED` mean
"no answer yet": retrying later can help. Every other code is a definite
refusal or a misconfiguration that retrying will not fix. Branch on the
readonly `err.transient`, which is `true` for exactly these four, rather
than listing codes yourself. The set is also exported as
`STRIPE_TRANSIENT_CODES` from `@tundraconnect/stripe/errors`.

```ts
import { StripeError } from '@tundraconnect/stripe/errors';

declare function callTheClient(): Promise<unknown>;

try {
  await callTheClient();
} catch (err) {
  if (err instanceof StripeError && err.transient) {
    // queue it and try again later
  }
  throw err;
}
```

| Context          | Present on | Meaning                                   |
| ---------------- | ---------- | ----------------------------------------- |
| `timeoutSeconds` | `TIMEOUT`  | The deadline that was missed, in seconds. |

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

[← Back to Stripe](../README.md)

## Webhook codes

| Code                        | Raised when                                             |
| --------------------------- | ------------------------------------------------------- |
| `WEBHOOK_INVALID_HEADERS`   | A required signature header is missing.                 |
| `WEBHOOK_TIMESTAMP_INVALID` | Unparseable timestamp, or outside the tolerance window. |
| `WEBHOOK_SIGNATURE_INVALID` | **Treat the request as forged.**                        |
