# Gitea API

Client configuration and endpoint methods for `@tundraconnect/gitea`.

## Configuration

```ts
import { Gitea } from '@tundraconnect/gitea';

const client = new Gitea({
  baseURL: 'https://codeberg.org',
  auth: { type: 'BEARER', token: 'your-access-token' },
});
```

| Option                | Type                     | Required | Default        | Description                                                                                                              |
| --------------------- | ------------------------ | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `auth`                | `GiteaAuth`              | yes      | —              | `{ type: 'BEARER', token, prefix? }`. `prefix` defaults to `token`, the scheme both projects document.                   |
| `baseURL`             | `string`                 | yes      | —              | Address of the server. `/api/v1` is added when missing.                                                                  |
| `createMissingLabels` | `boolean`                | no       | `true`         | Create a label that is put on an issue but does not exist. `false` fails with `LABEL_NOT_FOUND` before anything changes. |
| `headers`             | `Record<string, string>` | no       | —              | Extra headers on every request.                                                                                          |
| `timeout`             | `number`                 | no       | `30`           | Request timeout in seconds.                                                                                              |
| `maxRetryWait`        | `number`                 | no       | —              | Opt in to one retry of a 429 whose wait is within this many seconds.                                                     |
| `fetch`               | `typeof fetch`           | no       | global `fetch` | Sends every request: a proxy, a tracing wrapper, a test double.                                                          |

A missing or blank token throws `CONFIG_INVALID_TOKEN`, and a missing or
malformed `baseURL` `CONFIG_INVALID_BASE_URL`, both at construction.

The token is never readable back off the client, and no error contains it.

## Common rules

- Every method takes one object. `repo` is `owner/name`.
- Arguments are checked before anything is sent; a bad one throws
  `REQUEST_VALIDATION_ERROR` naming the field.
- Lists take `perPage` (1 to 100) and `cursor`, and return `nextCursor` when there
  is another page. Treat the cursor as opaque.
- Times are ISO 8601 strings, as the vendor sends them.
- Issues, comments, repositories and pull requests carry the vendor's own object in `raw`.

## Connection

### `testConnection({ repo? })`

Returns `{ login, repository }`, and throws when the token doesn't work or cannot
see `repo`. It does not prove the token may write.

```ts continued
const { login } = await client.testConnection({ repo: 'acme/website' });
console.log(login);
```

`login` is `null` when the token lacks the `read:user` scope.

## Issues

### `createIssue({ repo, title, ... })`

`POST /repos/{repo}/issues` &rarr; `Issue`

| Field       | Type       | Description                                     |
| ----------- | ---------- | ----------------------------------------------- |
| `repo`      | `string`   | Required.                                       |
| `title`     | `string`   | Required.                                       |
| `body`      | `string`   | Description, in Markdown.                       |
| `labels`    | `string[]` | Label names. One that doesn't exist is created. |
| `assignees` | `string[]` | Logins.                                         |
| `milestone` | `number`   | Milestone number, as in its URL.                |

```ts continued
const { externalId, issueNumber, url } = await client.createIssue({
  repo: 'acme/website',
  title: 'Login page returns 500',
  labels: ['bug'],
});
console.log(externalId, issueNumber, url);
```

### `getIssue({ repo, issueNumber })`

`GET /repos/{repo}/issues/{n}` &rarr; `Issue`

### `updateIssue({ repo, issueNumber, ... })`

`PATCH /repos/{repo}/issues/{n}` &rarr; `Issue`

Takes `state` (`'open'` or `'closed'`), `labels`, `title`, `body`, `assignees`
and `milestone` (`null` removes it). Fields left out stay as they are. `labels` and
`assignees` **replace** the whole list, and `[]` clears it.

```ts continued
await client.updateIssue({
  repo: 'acme/website',
  issueNumber: 42,
  state: 'closed',
  labels: ['bug', 'fixed'],
});
```

### `listIssues({ repo, state?, labels?, since?, perPage?, cursor? })`

`GET /repos/{repo}/issues` &rarr; `{ issues, nextCursor? }`

`state` is `'open'` (default), `'closed'` or `'all'`. `labels` keeps issues that carry
all of them, and `since` those updated at or after a time.

### `listAllIssues(options)`

An async generator over every page of `listIssues`.

## Comments

| Method               | Arguments                            | Returns                     |
| -------------------- | ------------------------------------ | --------------------------- |
| `createIssueComment` | `repo, issueNumber, body`            | `Comment`                   |
| `listIssueComments`  | `repo, issueNumber`, paging          | `{ comments, nextCursor? }` |
| `updateIssueComment` | `repo, issueNumber, commentId, body` | `Comment`                   |
| `deleteIssueComment` | `repo, issueNumber, commentId`       | `void`                      |

`issueNumber` is accepted, and not needed, when updating or deleting, so the same call works on the GitLab connect. A pull request's number works in place of an issue's.

## Labels

| Method             | Arguments                          | Returns                      |
| ------------------ | ---------------------------------- | ---------------------------- |
| `addIssueLabels`   | `repo, issueNumber, labels`        | every label now on the issue |
| `removeIssueLabel` | `repo, issueNumber, label`         | the labels left on the issue |
| `listLabels`       | `repo`, paging                     | `{ labels, nextCursor? }`    |
| `createLabel`      | `repo, name, color?, description?` | `Label`                      |

`color` is six hex digits, with or without `#`.

## Repositories

| Method             | Arguments | Returns                         |
| ------------------ | --------- | ------------------------------- |
| `getRepository`    | `repo`    | `Repository`                    |
| `listRepositories` | paging    | `{ repositories, nextCursor? }` |

Repositories the token's user can reach.

## Pull requests

| Method              | Arguments                                                              | Returns                         |
| ------------------- | ---------------------------------------------------------------------- | ------------------------------- |
| `listPullRequests`  | `repo, state?`, paging                                                 | `{ pullRequests, nextCursor? }` |
| `getPullRequest`    | `repo, pullRequestNumber`                                              | `PullRequest`                   |
| `createPullRequest` | `repo, title, sourceBranch, targetBranch, body?, draft?`               | `PullRequest`                   |
| `mergePullRequest`  | `repo, pullRequestNumber, method?, sha?, commitTitle?, commitMessage?` | `{ merged, sha }`               |

`state` in a result is `'open'`, `'closed'` or `'merged'`. `draft` adds the `WIP:` title prefix that marks one. Pass `sha` to refuse the
merge if someone pushed since you looked. `method` is `merge`, `squash` or `rebase`; `commitTitle` and `commitMessage`
replace the default text. The result's `sha` is always `null`.

A refused merge throws `NOT_MERGEABLE`, and an out-of-date `sha` `CONFLICT`.

## Webhook registration

| Method          | Arguments                    | Returns                     |
| --------------- | ---------------------------- | --------------------------- |
| `createWebhook` | `repo, url, secret, events?` | `Webhook`                   |
| `listWebhooks`  | `repo`, paging               | `{ webhooks, nextCursor? }` |
| `deleteWebhook` | `repo, webhookId`            | `void`                      |

Deliveries are JSON, signed with `secret`. `events` holds Gitea event names and
defaults to `['issues']`, which covers opening, closing, editing, labelling and
assigning.

No method returns the secret.

## Webhook deliveries

### `verifyWebhook({ rawBody, headers, secret })`

Resolves to `true` or `false`; nothing is sent. HMAC-SHA256 of the raw body against `X-Gitea-Signature`, `X-Forgejo-Signature`,
`X-Hub-Signature-256` or `X-Gogs-Signature`, whichever is sent.

Pass the raw body (`string` or `Uint8Array`), never a re-serialized one. `headers` is
a Fetch `Headers` or a plain object such as Node's `req.headers`. A blank secret
throws `CONFIG_INVALID_WEBHOOK_SECRET`, so that an unset environment variable does
not look like a bad signature.

### `parseWebhook({ rawBody, headers })`

Reads an issue change, or returns `null` for any other event. It does not check the
signature: call `verifyWebhook` first.

| Field         | Type                 | Description                           |
| ------------- | -------------------- | ------------------------------------- |
| `repo`        | `string`             | Repository path.                      |
| `issueNumber` | `number`             |                                       |
| `state`       | `'open' \| 'closed'` | State after the change.               |
| `labels`      | `string[]`           | Labels after the change.              |
| `action`      | `string`             | What happened, in the vendor's words. |
| `externalId`  | `string`             | The vendor's global id.               |
| `title`       | `string`             |                                       |
| `url`         | `string`             |                                       |
| `deliveryId`  | `string \| null`     | Use it to ignore repeats.             |

An issue delivery that cannot be read throws `WEBHOOK_MALFORMED_BODY`, so a change is
never dropped silently.

---

[← Back to Gitea](../README.md)
