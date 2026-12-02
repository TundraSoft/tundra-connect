# ntfy

Typed [ntfy](https://ntfy.sh) client for Deno, Bun, Node.js and Cloudflare
Workers. Publish push notifications to a topic on ntfy.sh or a self-hosted ntfy
server, with optional auth for protected topics.

[![JSR](https://jsr.io/badges/@tundraconnect/ntfy)](https://jsr.io/@tundraconnect/ntfy)
[![JSR Score](https://jsr.io/badges/@tundraconnect/ntfy/score)](https://jsr.io/@tundraconnect/ntfy)

## Overview

ntfy is an open, HTTP-based pub-sub protocol: publish a message to a topic,
and anyone subscribed to that topic gets notified. Topics on the public
`https://ntfy.sh` instance need **no account and no credentials** — pick a
topic name and start publishing. This connect exposes a single method,
`publish()`, covering ntfy's JSON publish form (`POST /`), which is a strict
superset of the plain-text `POST /<topic>` form. It uses RESTler for
transport and Guardian for runtime request/response validation.

```ts
import { Ntfy } from '@tundraconnect/ntfy';

// No account, no API key — just pick a topic and publish.
const client = new Ntfy();
await client.publish({ topic: 'mytopic', message: 'Hello from ntfy!' });
```

## Testing your code

Your tests don't need to fake HTTP. Have your code take a `Ntfy` instance
and pass in a stand-in that returns the shapes from
`@tundraconnect/ntfy/schemas` or throws a real `NtfyError`:

```ts
import { NtfyError } from '@tundraconnect/ntfy/errors';

const outage = new NtfyError('SERVICE_UNAVAILABLE', { status: 503 });
console.log(outage.code);
```

To exercise the client itself against a fake transport, pass a `fetch`
function in the constructor options. The client sends every request
through it, so the same option fits a proxy, a tracing wrapper or an
SSRF-pinned fetch.

## Documentation

| Topic                                                                     | Description                                |
| ------------------------------------------------------------------------- | ------------------------------------------ |
| [API](https://github.com/TundraSoft/tundra-connect/wiki/ntfy-API)         | Client configuration and endpoint methods  |
| [Errors](https://github.com/TundraSoft/tundra-connect/wiki/ntfy-Errors)   | Error codes and diagnostic metadata        |
| [Schemas](https://github.com/TundraSoft/tundra-connect/wiki/ntfy-Schemas) | Public Guardian schemas and inferred types |

## Upstream

- [ntfy.sh documentation](https://docs.ntfy.sh/)
- [ntfy.sh publish reference](https://docs.ntfy.sh/publish/)

## Installation

**Deno:**

```sh
deno add jsr:@tundraconnect/ntfy
```

**Bun:**

```sh
bunx jsr add @tundraconnect/ntfy
```

**Node.js:**

```sh
npx jsr add @tundraconnect/ntfy
```

## Quick Start

```ts
import { Ntfy } from '@tundraconnect/ntfy';

const client = new Ntfy();

const message = await client.publish({
  topic: 'mytopic',
  title: 'Disk space alert',
  message: 'Disk usage on server1 is at 90%',
  priority: 4,
  tags: ['warning', 'floppy_disk'],
});

console.log(message.id);
```

Publishing to a protected topic, or against a self-hosted instance, only
needs `auth`/`baseURL` — both plain `RESTlerOptions` fields:

```ts
import { Ntfy } from '@tundraconnect/ntfy';

const client = new Ntfy({
  baseURL: 'https://ntfy.example.com',
  auth: { type: 'BEARER', token: 'tk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' },
});
```

## Limits

The public `https://ntfy.sh` instance enforces (as documented, subject to
change): a default request-rate limit of 60 requests burst then 1 per 10s
per visitor, a 4,096-byte message body before ntfy auto-converts it to an
attachment, and a 15 MB max attachment size (100 MB total per visitor,
expiring after 3 hours). See the
[ntfy.sh docs](https://docs.ntfy.sh/publish/#limitations) for current
numbers — this connect does not enforce them client-side.

## License

MIT. Part of [Tundra Connect](https://github.com/TundraSoft/tundra-connect),
typed vendor API clients for Deno, Bun, Node.js and Cloudflare Workers.
