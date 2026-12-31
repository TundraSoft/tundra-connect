# GitHub

Typed [GitHub](https://github.com) REST API client for Deno, Bun, Node.js and
Cloudflare Workers. Create, read, update, label and comment on issues, open and
merge pull requests, read repositories, register webhooks, and verify and parse
webhook deliveries. A lightweight alternative to `octokit` / `@octokit/rest` for
the endpoints it covers.

[![JSR](https://jsr.io/badges/@tundraconnect/github)](https://jsr.io/@tundraconnect/github)
[![JSR Score](https://jsr.io/badges/@tundraconnect/github/score)](https://jsr.io/@tundraconnect/github)

## Overview

| Method               | Endpoint                                        |
| -------------------- | ----------------------------------------------- |
| `testConnection`     | `GET /user`                                     |
| `createIssue`        | `POST /repos/{repo}/issues`                     |
| `getIssue`           | `GET /repos/{repo}/issues/{n}`                  |
| `updateIssue`        | `PATCH /repos/{repo}/issues/{n}`                |
| `listIssues`         | `GET /repos/{repo}/issues`                      |
| `listAllIssues`      | every page of `listIssues`                      |
| `createIssueComment` | `POST /repos/{repo}/issues/{n}/comments`        |
| `listIssueComments`  | `GET /repos/{repo}/issues/{n}/comments`         |
| `updateIssueComment` | `PATCH /repos/{repo}/issues/comments/{id}`      |
| `deleteIssueComment` | `DELETE /repos/{repo}/issues/comments/{id}`     |
| `addIssueLabels`     | `POST /repos/{repo}/issues/{n}/labels`          |
| `removeIssueLabel`   | `DELETE /repos/{repo}/issues/{n}/labels/{name}` |
| `listLabels`         | `GET /repos/{repo}/labels`                      |
| `createLabel`        | `POST /repos/{repo}/labels`                     |
| `getRepository`      | `GET /repos/{repo}`                             |
| `listRepositories`   | `GET /user/repos`                               |
| `listPullRequests`   | `GET /repos/{repo}/pulls`                       |
| `getPullRequest`     | `GET /repos/{repo}/pulls/{n}`                   |
| `createPullRequest`  | `POST /repos/{repo}/pulls`                      |
| `mergePullRequest`   | `PUT /repos/{repo}/pulls/{n}/merge`             |
| `createWebhook`      | `POST /repos/{repo}/hooks`                      |
| `listWebhooks`       | `GET /repos/{repo}/hooks`                       |
| `deleteWebhook`      | `DELETE /repos/{repo}/hooks/{id}`               |
| `verifyWebhook`      | — (local signature check)                       |
| `parseWebhook`       | — (local)                                       |

```ts
import { GitHub } from '@tundraconnect/github';

const client = new GitHub({
  auth: { type: 'BEARER', token: 'github_pat_xxxxxxxx' },
});

const issue = await client.createIssue({
  repo: 'acme/website',
  title: 'Login page returns 500',
  body: 'Seen since the last deploy.',
  labels: ['bug'],
});
console.log(issue.issueNumber, issue.url);
```

For GitHub Enterprise Server pass `baseURL: 'https://HOST/api/v3'`. The token
can be a personal access token (fine-grained or classic), an OAuth token, a
GitHub App user or installation token, or the `GITHUB_TOKEN` of a workflow.
GitHub refuses requests without a `User-Agent`; the client sends
`tundraconnect-github` unless you set your own in `headers`.

### The same code for every git host

[`@tundraconnect/gitlab`](https://jsr.io/@tundraconnect/gitlab) and
[`@tundraconnect/gitea`](https://jsr.io/@tundraconnect/gitea) have the same issue,
comment, label, repository and webhook methods, taking the same arguments and
returning the same shapes. On GitLab a pull request is a merge request.
Every result keeps the vendor's own object in `raw`.

## Testing your code

Your tests don't need to fake HTTP. Have your code take a `GitHub` instance and
pass in a stand-in that returns the shapes from `@tundraconnect/github/schemas` or throws a real
`GitHubError`:

```ts
import { GitHubError } from '@tundraconnect/github/errors';

const outage = new GitHubError('SERVICE_UNAVAILABLE', { status: 503 });
console.log(outage.code);
```

To exercise the client itself against a fake transport, pass a `fetch` function
in the constructor options. The client sends every request through it, so the
same option fits a proxy, a tracing wrapper or an SSRF-pinned fetch.

## Documentation

| Topic                                                                       | Description                                |
| --------------------------------------------------------------------------- | ------------------------------------------ |
| [API](https://github.com/TundraSoft/tundra-connect/wiki/GitHub-API)         | Client configuration and endpoint methods  |
| [Errors](https://github.com/TundraSoft/tundra-connect/wiki/GitHub-Errors)   | Error codes and diagnostic metadata        |
| [Schemas](https://github.com/TundraSoft/tundra-connect/wiki/GitHub-Schemas) | Public Guardian schemas and inferred types |

## Upstream

- [REST API reference](https://docs.github.com/en/rest)
- [Webhook events and payloads](https://docs.github.com/en/webhooks/webhook-events-and-payloads)
- [Validating webhook deliveries](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries)
- [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new)
- [Create a GitHub account](https://github.com/signup)

## Installation

**Deno:**

```sh
deno add jsr:@tundraconnect/github
```

**Bun:**

```sh
bunx jsr add @tundraconnect/github
```

**Node.js:**

```sh
npx jsr add @tundraconnect/github
```

## Quick Start

```ts
import { GitHub } from '@tundraconnect/github';
import { GitHubError } from '@tundraconnect/github/errors';

const client = new GitHub({
  auth: { type: 'BEARER', token: Deno.env.get('GITHUB_TOKEN')! },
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
  if (err instanceof GitHubError && err.transient) {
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
const secret = Deno.env.get('GITHUB_WEBHOOK_SECRET')!;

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

The signature in `X-Hub-Signature-256` is checked in constant time. GitHub signs
no timestamp, so remember `deliveryId` to ignore repeats.

### Good to know

- GitHub ignores `labels`, `assignees` and `milestone` without an error when the
  token has no push access. The returned issue shows what was applied.
- GitHub lists pull requests among the issues. `listIssues` leaves them out, so a
  page can be short, or empty, while `nextCursor` still points to more.
- `getIssue` also accepts a pull request's number: check `isPullRequest`.

## License

MIT. Part of [Tundra Connect](https://github.com/TundraSoft/tundra-connect),
typed vendor API clients for Deno, Bun, Node.js and Cloudflare Workers.
