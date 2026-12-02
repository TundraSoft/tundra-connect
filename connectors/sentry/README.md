# Sentry

Typed client for [Sentry's organization and project REST
API](https://docs.sentry.io/api/) (`https://sentry.io/api/0/`) for Deno, Bun,
Node.js and Cloudflare Workers. List projects; list, fetch and update issues;
read issue events; and create releases. This is the management API. To capture
and report errors, use Sentry's own SDKs.

[![JSR](https://jsr.io/badges/@tundraconnect/sentry)](https://jsr.io/@tundraconnect/sentry)
[![JSR Score](https://jsr.io/badges/@tundraconnect/sentry/score)](https://jsr.io/@tundraconnect/sentry)

## Overview

Sentry is an error-tracking and performance-monitoring platform. This
connect covers reading and triaging issues (list/get/update, plus an
issue's raw events), listing projects, and publishing releases against
Sentry's organization-scoped REST API. It uses RESTler for transport and
Guardian for runtime request/response validation.

It does **not** implement the separate DSN-based event-ingestion protocol
(the semi-binary envelope format an SDK uses to _report_ a new
error/exception into Sentry) — that's architecturally foreign to this
connect's request/response client pattern and out of scope here.

```ts
import { Sentry } from '@tundraconnect/sentry';

const client = new Sentry({
  auth: { type: 'BEARER', token: 'sntrys_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
  organization: 'my-org',
});
```

## Testing your code

Your tests don't need to fake HTTP. Have your code take a `Sentry` instance
and pass in a stand-in that returns the shapes from
`@tundraconnect/sentry/schemas` or throws a real `SentryError`:

```ts
import { SentryError } from '@tundraconnect/sentry/errors';

const outage = new SentryError('SERVICE_UNAVAILABLE', { status: 503 });
console.log(outage.code);
```

To exercise the client itself against a fake transport, pass a `fetch`
function in the constructor options. The client sends every request
through it, so the same option fits a proxy, a tracing wrapper or an
SSRF-pinned fetch.

## Documentation

| Topic                                                                       | Description                                |
| --------------------------------------------------------------------------- | ------------------------------------------ |
| [API](https://github.com/TundraSoft/tundra-connect/wiki/Sentry-API)         | Client configuration and endpoint methods  |
| [Errors](https://github.com/TundraSoft/tundra-connect/wiki/Sentry-Errors)   | Error codes and diagnostic metadata        |
| [Schemas](https://github.com/TundraSoft/tundra-connect/wiki/Sentry-Schemas) | Public Guardian schemas and inferred types |

## Upstream

- [Sentry API reference](https://docs.sentry.io/api/)
- [Create a Sentry account](https://sentry.io/signup/)

## Installation

**Deno:**

```sh
deno add jsr:@tundraconnect/sentry
```

**Bun:**

```sh
bunx jsr add @tundraconnect/sentry
```

**Node.js:**

```sh
npx jsr add @tundraconnect/sentry
```

## Quick Start

```ts
import { Sentry } from '@tundraconnect/sentry';

const client = new Sentry({
  auth: { type: 'BEARER', token: 'sntrys_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
  organization: 'my-org',
});

const { issues } = await client.listIssues({ query: 'is:unresolved' });
for (const issue of issues) {
  console.log(issue.shortId, issue.title, issue.level);
}
```

## License

MIT. Part of [Tundra Connect](https://github.com/TundraSoft/tundra-connect),
typed vendor API clients for Deno, Bun, Node.js and Cloudflare Workers.
