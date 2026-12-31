# Gitea Errors

Every failure from `@tundraconnect/gitea` is a `GiteaError`. Branch on its readonly `code`, never on
the message.

```ts
import { Gitea } from '@tundraconnect/gitea';
import { GiteaError } from '@tundraconnect/gitea/errors';

const client = new Gitea({
  baseURL: 'https://codeberg.org',
  auth: { type: 'BEARER', token: 'your-access-token' },
});

try {
  await client.getIssue({ repo: 'acme/website', issueNumber: 42 });
} catch (err) {
  if (err instanceof GiteaError && err.code === 'RATE_LIMITED') {
    console.log('retry after', err.getContextValue('retryAfterSeconds'), 's');
  }
  throw err;
}
```

## Codes

| Code                            | Raised when                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `CONFIG_INVALID_TOKEN`          | `auth` is missing, is not `BEARER`, or its `token` is blank.                                                                |
| `CONFIG_INVALID_BASE_URL`       | `baseURL` is missing or not an http(s) address.                                                                             |
| `CONFIG_INVALID_WEBHOOK_SECRET` | The `secret` given to `verifyWebhook` is blank.                                                                             |
| `REQUEST_VALIDATION_ERROR`      | An argument failed the local check; nothing was sent.                                                                       |
| `INVALID_REQUEST`               | Gitea rejected the request (400 or 422).                                                                                    |
| `AUTH_FAILED`                   | The token is missing, wrong or expired (401).                                                                               |
| `FORBIDDEN`                     | The token may not do this (403).                                                                                            |
| `NOT_FOUND`                     | It does not exist, or the token cannot see it (404).                                                                        |
| `GONE`                          | It was deleted, or issues are turned off for the repository (410).                                                          |
| `CONFLICT`                      | It already exists or changed meanwhile, such as an out-of-date `sha` on a merge (409), or the repository is archived (423). |
| `NOT_MERGEABLE`                 | The pull request cannot be merged: conflicts, a draft, failing checks (405).                                                |
| `LABEL_NOT_FOUND`               | A label does not exist and `createMissingLabels` is `false`, or `removeIssueLabel` names one the issue does not carry.      |
| `RATE_LIMITED`                  | Too many requests (429).                                                                                                    |
| `SERVICE_UNAVAILABLE`           | Gitea answered with a 5xx.                                                                                                  |
| `TIMEOUT`                       | No answer within `timeout` seconds.                                                                                         |
| `NETWORK_ERROR`                 | The request failed before any answer; the original error is the `cause`.                                                    |
| `RESPONSE_ERROR`                | A successful answer did not match the expected schema.                                                                      |
| `WEBHOOK_MALFORMED_BODY`        | `parseWebhook` could not read an issue delivery.                                                                            |
| `UNKNOWN_ERROR`                 | Any other status.                                                                                                           |

`RATE_LIMITED`, `SERVICE_UNAVAILABLE`, `TIMEOUT` and `NETWORK_ERROR` are
**transient**: try again later. `err.transient` is `true` for exactly these, and the
set is exported as `GITEA_TRANSIENT_CODES`.

After a `TIMEOUT` or `NETWORK_ERROR` a write may still have gone through. None of
these APIs has idempotency keys, so check before repeating a `createIssue`.

## Context

`err.status` is the HTTP status, or `undefined` when there was none. Read the rest
with `err.getContextValue(name)`:

| Name                | Present on                                           | Value                                                |
| ------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `vendorMessage`     | an error status                                      | Gitea's own message, with its field errors.          |
| `retryAfterSeconds` | `RATE_LIMITED`                                       | Seconds to wait, when Gitea says.                    |
| `retried`           | `RATE_LIMITED`                                       | With `maxRetryWait`: whether the one retry was used. |
| `timeoutSeconds`    | `TIMEOUT`                                            | The deadline that passed.                            |
| `reason`            | `REQUEST_VALIDATION_ERROR`, `WEBHOOK_MALFORMED_BODY` | What is wrong.                                       |
| `responseError`     | `RESPONSE_ERROR`                                     | Each field that did not match.                       |

The token never appears in an error.

---

[← Back to Gitea](../README.md)
