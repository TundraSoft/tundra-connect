# Gitea

Typed [Gitea](https://about.gitea.com) and [Forgejo](https://forgejo.org) API
client for Deno, Bun, Node.js and Cloudflare Workers. Works with any server of
either project, [Codeberg](https://codeberg.org) and gitea.com included. Create,
read, update, label and comment on issues, open and merge pull requests, read
repositories, register webhooks, and verify and parse webhook deliveries.

[![JSR](https://jsr.io/badges/@tundraconnect/gitea)](https://jsr.io/@tundraconnect/gitea)
[![JSR Score](https://jsr.io/badges/@tundraconnect/gitea/score)](https://jsr.io/@tundraconnect/gitea)

## Overview

| Method               | Endpoint                                      |
| -------------------- | --------------------------------------------- |
| `testConnection`     | `GET /user`                                   |
| `createIssue`        | `POST /repos/{repo}/issues`                   |
| `getIssue`           | `GET /repos/{repo}/issues/{n}`                |
| `updateIssue`        | `PATCH /repos/{repo}/issues/{n}`              |
| `listIssues`         | `GET /repos/{repo}/issues`                    |
| `listAllIssues`      | every page of `listIssues`                    |
| `createIssueComment` | `POST /repos/{repo}/issues/{n}/comments`      |
| `listIssueComments`  | `GET /repos/{repo}/issues/{n}/comments`       |
| `updateIssueComment` | `PATCH /repos/{repo}/issues/comments/{id}`    |
| `deleteIssueComment` | `DELETE /repos/{repo}/issues/comments/{id}`   |
| `addIssueLabels`     | `POST /repos/{repo}/issues/{n}/labels`        |
| `removeIssueLabel`   | `DELETE /repos/{repo}/issues/{n}/labels/{id}` |
| `listLabels`         | `GET /repos/{repo}/labels`                    |
| `createLabel`        | `POST /repos/{repo}/labels`                   |
| `getRepository`      | `GET /repos/{repo}`                           |
| `listRepositories`   | `GET /user/repos`                             |
| `listPullRequests`   | `GET /repos/{repo}/pulls`                     |
| `getPullRequest`     | `GET /repos/{repo}/pulls/{n}`                 |
| `createPullRequest`  | `POST /repos/{repo}/pulls`                    |
| `mergePullRequest`   | `POST /repos/{repo}/pulls/{n}/merge`          |
| `createWebhook`      | `POST /repos/{repo}/hooks`                    |
| `listWebhooks`       | `GET /repos/{repo}/hooks`                     |
| `deleteWebhook`      | `DELETE /repos/{repo}/hooks/{id}`             |
| `verifyWebhook`      | — (local signature check)                     |
| `parseWebhook`       | — (local)                                     |

```ts
import { Gitea } from '@tundraconnect/gitea';

const client = new Gitea({
  baseURL: 'https://codeberg.org',
  auth: { type: 'BEARER', token: 'your-access-token' },
});

const issue = await client.createIssue({
  repo: 'acme/website',
  title: 'Login page returns 500',
  body: 'Seen since the last deploy.',
  labels: ['bug'],
});
console.log(issue.issueNumber, issue.url);
```

`baseURL` is required: it is the address of your server, and `/api/v1` is added
for you. Create the token under Settings, Applications, with write access to
issues and repositories (`read:user` too, so `testConnection` can name its
user).

### The same code for every git host

[`@tundraconnect/github`](https://jsr.io/@tundraconnect/github) and
[`@tundraconnect/gitlab`](https://jsr.io/@tundraconnect/gitlab) have the same issue,
comment, label, repository and webhook methods, taking the same arguments and
returning the same shapes. On GitLab a pull request is a merge request.
Every result keeps the vendor's own object in `raw`.

## Testing your code

Your tests don't need to fake HTTP. Have your code take a `Gitea` instance and
pass in a stand-in that returns the shapes from `@tundraconnect/gitea/schemas` or throws a real
`GiteaError`:

```ts
import { GiteaError } from '@tundraconnect/gitea/errors';

const outage = new GiteaError('SERVICE_UNAVAILABLE', { status: 503 });
console.log(outage.code);
```

To exercise the client itself against a fake transport, pass a `fetch` function
in the constructor options. The client sends every request through it, so the
same option fits a proxy, a tracing wrapper or an SSRF-pinned fetch.

## Documentation

| Topic                                                                      | Description                                |
| -------------------------------------------------------------------------- | ------------------------------------------ |
| [API](https://github.com/TundraSoft/tundra-connect/wiki/Gitea-API)         | Client configuration and endpoint methods  |
| [Errors](https://github.com/TundraSoft/tundra-connect/wiki/Gitea-Errors)   | Error codes and diagnostic metadata        |
| [Schemas](https://github.com/TundraSoft/tundra-connect/wiki/Gitea-Schemas) | Public Guardian schemas and inferred types |

## Upstream

- [Gitea API reference](https://docs.gitea.com/api/)
- [Gitea webhooks](https://docs.gitea.com/usage/webhooks)
- [Forgejo API usage](https://forgejo.org/docs/latest/user/api-usage/)
- [Forgejo webhooks](https://forgejo.org/docs/latest/user/webhooks/)
- [Create a Codeberg account](https://codeberg.org/user/sign_up)

## Installation

**Deno:**

```sh
deno add jsr:@tundraconnect/gitea
```

**Bun:**

```sh
bunx jsr add @tundraconnect/gitea
```

**Node.js:**

```sh
npx jsr add @tundraconnect/gitea
```

## Quick Start

```ts
import { Gitea } from '@tundraconnect/gitea';
import { GiteaError } from '@tundraconnect/gitea/errors';

const client = new Gitea({
  baseURL: 'https://codeberg.org',
  auth: { type: 'BEARER', token: Deno.env.get('GITEA_TOKEN')! },
});

const repo = 'acme/website';
try {
  await client.testConnection({ repo }); // throws, and says why, if it can't

  const { issueNumber } = await client.createIssue({
    repo,
    title: 'Login page returns 500',
    labels: ['bug'],
  });
  await client.createIssueComment({ repo, issueNumber, body: 'On it.' });
  await client.updateIssue({ repo, issueNumber, state: 'closed' });
} catch (err) {
  // Branch on the stable code, never on the message.
  if (err instanceof GiteaError && err.transient) {
    console.error('try again later:', err.code);
  }
  throw err;
}
```

### Listing

```ts continued
const page = await client.listIssues({ repo, state: 'all', perPage: 50 });
console.log(page.issues.length, page.nextCursor); // pass it as `cursor`

for await (const issue of client.listAllIssues({ repo, labels: ['bug'] })) {
  console.log(issue.issueNumber, issue.title);
}
```

### Webhooks

Register one with `createWebhook`, then verify the **raw** body and read the issue
change:

```ts continued
const secret = Deno.env.get('GITEA_WEBHOOK_SECRET')!;

Deno.serve(async (request) => {
  const rawBody = await request.text(); // text(), never json()
  const { headers } = request;
  if (!await client.verifyWebhook({ rawBody, headers, secret })) {
    return new Response('bad signature', { status: 401 });
  }
  const event = client.parseWebhook({ rawBody, headers });
  if (event) { // null for anything but an issue change
    console.log(event.repo, event.issueNumber, event.state, event.labels);
  }
  return new Response(null, { status: 204 });
});
```

The signature in `X-Gitea-Signature` (`X-Forgejo-Signature` on Forgejo) is checked
in constant time. No timestamp is signed, so remember `deliveryId` to ignore
repeats.

### Good to know

- Gitea's API takes label ids. The client looks names up in the repository and its
  organization, and creates the missing ones as GitHub and GitLab do. Pass
  `createMissingLabels: false` to get `LABEL_NOT_FOUND` instead.
- `updateIssue` with labels and other changes is two requests, because labels have
  their own endpoint. If the second fails the first is already applied; repeating
  the call is safe.
- A label filter whose name doesn't exist is ignored by the server, so
  `listIssues` checks the labels itself. A page can be short while `nextCursor`
  still points to more.
- `mergePullRequest` returns `sha: null`: the server doesn't report the commit.

## License

MIT. Part of [Tundra Connect](https://github.com/TundraSoft/tundra-connect),
typed vendor API clients for Deno, Bun, Node.js and Cloudflare Workers.
