# GitLab

Typed [GitLab](https://gitlab.com) REST API client for Deno, Bun, Node.js and
Cloudflare Workers, on gitlab.com and self-managed servers. Create, read,
update, label and comment on issues, open and merge merge requests, read
projects, register webhooks, and verify and parse webhook deliveries. A
lightweight alternative to `@gitbeaker/rest` for the endpoints it covers.

[![JSR](https://jsr.io/badges/@tundraconnect/gitlab)](https://jsr.io/@tundraconnect/gitlab)
[![JSR Score](https://jsr.io/badges/@tundraconnect/gitlab/score)](https://jsr.io/@tundraconnect/gitlab)

## Overview

| Method                      | Endpoint                                         |
| --------------------------- | ------------------------------------------------ |
| `testConnection`            | `GET /user`                                      |
| `createIssue`               | `POST /projects/{repo}/issues`                   |
| `getIssue`                  | `GET /projects/{repo}/issues/{n}`                |
| `updateIssue`               | `PUT /projects/{repo}/issues/{n}`                |
| `listIssues`                | `GET /projects/{repo}/issues`                    |
| `listAllIssues`             | every page of `listIssues`                       |
| `createIssueComment`        | `POST /projects/{repo}/issues/{n}/notes`         |
| `listIssueComments`         | `GET /projects/{repo}/issues/{n}/notes`          |
| `updateIssueComment`        | `PUT /projects/{repo}/issues/{n}/notes/{id}`     |
| `deleteIssueComment`        | `DELETE /projects/{repo}/issues/{n}/notes/{id}`  |
| `addIssueLabels`            | `PUT /projects/{repo}/issues/{n}`                |
| `removeIssueLabel`          | `PUT /projects/{repo}/issues/{n}`                |
| `listLabels`                | `GET /projects/{repo}/labels`                    |
| `createLabel`               | `POST /projects/{repo}/labels`                   |
| `getRepository`             | `GET /projects/{repo}`                           |
| `listRepositories`          | `GET /projects?membership=true`                  |
| `listMergeRequests`         | `GET /projects/{repo}/merge_requests`            |
| `getMergeRequest`           | `GET /projects/{repo}/merge_requests/{n}`        |
| `createMergeRequest`        | `POST /projects/{repo}/merge_requests`           |
| `createMergeRequestComment` | `POST /projects/{repo}/merge_requests/{n}/notes` |
| `mergeMergeRequest`         | `PUT /projects/{repo}/merge_requests/{n}/merge`  |
| `createWebhook`             | `POST /projects/{repo}/hooks`                    |
| `listWebhooks`              | `GET /projects/{repo}/hooks`                     |
| `deleteWebhook`             | `DELETE /projects/{repo}/hooks/{id}`             |
| `verifyWebhook`             | — (local signature check)                        |
| `parseWebhook`              | — (local)                                        |

```ts
import { GitLab } from '@tundraconnect/gitlab';

const client = new GitLab({
  auth: { type: 'BEARER', token: 'glpat-xxxxxxxx' },
});

const issue = await client.createIssue({
  repo: 'acme/website',
  title: 'Login page returns 500',
  body: 'Seen since the last deploy.',
  labels: ['bug'],
});
console.log(issue.issueNumber, issue.url);
```

For a self-managed server pass `baseURL: 'https://gitlab.example.com'`; `/api/v4`
is added for you. The token can be a personal, project or group access token, or
an OAuth token, with the `api` scope. `repo` is the project path, nested groups
included, or its numeric id.

### The same code for every git host

[`@tundraconnect/github`](https://jsr.io/@tundraconnect/github) and
[`@tundraconnect/gitea`](https://jsr.io/@tundraconnect/gitea) have the same issue,
comment, label, repository and webhook methods, taking the same arguments and
returning the same shapes. A pull request is a merge request here, with `mergeRequestNumber`.
Every result keeps the vendor's own object in `raw`.

## Testing your code

Your tests don't need to fake HTTP. Have your code take a `GitLab` instance and
pass in a stand-in that returns the shapes from `@tundraconnect/gitlab/schemas` or throws a real
`GitLabError`:

```ts
import { GitLabError } from '@tundraconnect/gitlab/errors';

const outage = new GitLabError('SERVICE_UNAVAILABLE', { status: 503 });
console.log(outage.code);
```

To exercise the client itself against a fake transport, pass a `fetch` function
in the constructor options. The client sends every request through it, so the
same option fits a proxy, a tracing wrapper or an SSRF-pinned fetch.

## Documentation

| Topic                                                                       | Description                                |
| --------------------------------------------------------------------------- | ------------------------------------------ |
| [API](https://github.com/TundraSoft/tundra-connect/wiki/GitLab-API)         | Client configuration and endpoint methods  |
| [Errors](https://github.com/TundraSoft/tundra-connect/wiki/GitLab-Errors)   | Error codes and diagnostic metadata        |
| [Schemas](https://github.com/TundraSoft/tundra-connect/wiki/GitLab-Schemas) | Public Guardian schemas and inferred types |

## Upstream

- [REST API reference](https://docs.gitlab.com/api/rest/)
- [Issues API](https://docs.gitlab.com/api/issues/)
- [Webhooks](https://docs.gitlab.com/user/project/integrations/webhooks/)
- [Create a personal access token](https://gitlab.com/-/user_settings/personal_access_tokens)
- [Create a GitLab account](https://gitlab.com/users/sign_up)

## Installation

**Deno:**

```sh
deno add jsr:@tundraconnect/gitlab
```

**Bun:**

```sh
bunx jsr add @tundraconnect/gitlab
```

**Node.js:**

```sh
npx jsr add @tundraconnect/gitlab
```

## Quick Start

```ts
import { GitLab } from '@tundraconnect/gitlab';
import { GitLabError } from '@tundraconnect/gitlab/errors';

const client = new GitLab({
  auth: { type: 'BEARER', token: Deno.env.get('GITLAB_TOKEN')! },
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
  if (err instanceof GitLabError && err.transient) {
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
const secret = Deno.env.get('GITLAB_WEBHOOK_SECRET')!;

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

GitLab has two ways to authenticate a delivery, and the secret's form picks one:

- **Signing token** (`whsec_...`, GitLab 19.0 and later, recommended): GitLab signs
  each delivery. The signature covers the body and the time, and deliveries older
  than five minutes are refused.
- **Secret token** (any other value): sent as is in `X-Gitlab-Token` and compared
  in constant time. It shows the sender knows the secret, not that the body is
  unchanged.

Create a signing token as `whsec_` followed by 32 random bytes in base64.

### Good to know

- States are `open` and `closed`, as on the other git connects, not GitLab's
  `opened`. GitLab's own object is in `raw`.
- A label name cannot contain a comma: GitLab separates names with one.
- GitLab wants ids for assignees and milestones, so the client looks up the
  usernames and the milestone number you pass: one extra request for each. For a
  group's milestone, which has no number in the project, pass `milestoneId`.
- Tasks and other work items are not issues to this client: `parseWebhook` returns
  `null` for them.

## License

MIT. Part of [Tundra Connect](https://github.com/TundraSoft/tundra-connect),
typed vendor API clients for Deno, Bun, Node.js and Cloudflare Workers.
