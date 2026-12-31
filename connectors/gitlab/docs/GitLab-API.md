# GitLab API

Client configuration and endpoint methods for `@tundraconnect/gitlab`.

## Configuration

```ts
import { GitLab } from '@tundraconnect/gitlab';

const client = new GitLab({
  auth: { type: 'BEARER', token: 'glpat-xxxxxxxx' },
});
```

| Option         | Type                     | Required | Default                     | Description                                                          |
| -------------- | ------------------------ | -------- | --------------------------- | -------------------------------------------------------------------- |
| `auth`         | `GitLabAuth`             | yes      | —                           | `{ type: 'BEARER', token, prefix? }`. `prefix` defaults to `Bearer`. |
| `baseURL`      | `string`                 | no       | `https://gitlab.com/api/v4` | Address of a self-managed server. `/api/v4` is added when missing.   |
| `headers`      | `Record<string, string>` | no       | —                           | Extra headers on every request.                                      |
| `timeout`      | `number`                 | no       | `30`                        | Request timeout in seconds.                                          |
| `maxRetryWait` | `number`                 | no       | —                           | Opt in to one retry of a 429 whose wait is within this many seconds. |
| `fetch`        | `typeof fetch`           | no       | global `fetch`              | Sends every request: a proxy, a tracing wrapper, a test double.      |

A missing or blank token throws `CONFIG_INVALID_TOKEN`, and a malformed `baseURL`
`CONFIG_INVALID_BASE_URL`, both at construction.

The token is never readable back off the client, and no error contains it.

## Common rules

- Every method takes one object. `repo` is `group/project`, nested groups too, or a numeric project id.
- Arguments are checked before anything is sent; a bad one throws
  `REQUEST_VALIDATION_ERROR` naming the field.
- Lists take `perPage` (1 to 100) and `cursor`, and return `nextCursor` when there
  is another page. Treat the cursor as opaque.
- Times are ISO 8601 strings, as the vendor sends them.
- Issues, comments, repositories and merge requests carry the vendor's own object in `raw`.

## Connection

### `testConnection({ repo? })`

Returns `{ login, repository }`, and throws when the token doesn't work or cannot
see `repo`. It does not prove the token may write.

```ts continued
const { login } = await client.testConnection({ repo: 'acme/website' });
console.log(login);
```

For a project or group access token `login` is its bot user.

## Issues

### `createIssue({ repo, title, ... })`

`POST /projects/{repo}/issues` &rarr; `Issue`

| Field          | Type       | Description                                                             |
| -------------- | ---------- | ----------------------------------------------------------------------- |
| `repo`         | `string`   | Required.                                                               |
| `title`        | `string`   | Required.                                                               |
| `body`         | `string`   | Description, in Markdown.                                               |
| `labels`       | `string[]` | Label names. One that doesn't exist is created.                         |
| `assignees`    | `string[]` | Usernames. The Free tier keeps one.                                     |
| `milestone`    | `number`   | Number of a project milestone, as in its URL.                           |
| `milestoneId`  | `number`   | Global id of a milestone, for a group's. Not together with `milestone`. |
| `confidential` | `boolean`  | Visible only to project members.                                        |

```ts continued
const { externalId, issueNumber, url } = await client.createIssue({
  repo: 'acme/website',
  title: 'Login page returns 500',
  labels: ['bug'],
});
console.log(externalId, issueNumber, url);
```

### `getIssue({ repo, issueNumber })`

`GET /projects/{repo}/issues/{n}` &rarr; `Issue`

### `updateIssue({ repo, issueNumber, ... })`

`PUT /projects/{repo}/issues/{n}` &rarr; `Issue`

Takes `state` (`'open'` or `'closed'`), `labels`, `title`, `body`, `assignees`, `confidential`,
`milestone` (`null` removes it) and `milestoneId`. Fields left out stay as they are. `labels` and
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

`GET /projects/{repo}/issues` &rarr; `{ issues, nextCursor? }`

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

Lines GitLab writes itself, such as “closed”, are left out of the list, and a comment's `url` is always `null`. GitLab runs quick actions such as `/close` found in the text of a new comment.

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

Projects the token's user is a member of.

## Merge requests

| Method                      | Arguments                                                               | Returns                          |
| --------------------------- | ----------------------------------------------------------------------- | -------------------------------- |
| `listMergeRequests`         | `repo, state?`, paging                                                  | `{ mergeRequests, nextCursor? }` |
| `getMergeRequest`           | `repo, mergeRequestNumber`                                              | `MergeRequest`                   |
| `createMergeRequest`        | `repo, title, sourceBranch, targetBranch, body?, draft?`                | `MergeRequest`                   |
| `createMergeRequestComment` | `repo, mergeRequestNumber, body`                                        | `Comment`                        |
| `mergeMergeRequest`         | `repo, mergeRequestNumber, method?, sha?, commitTitle?, commitMessage?` | `{ merged, sha }`                |

`state` in a result is `'open'`, `'closed'` or `'merged'`. `draft` adds the `Draft:` title prefix that marks one. Pass `sha` to refuse the
merge if someone pushed since you looked. `method` is `merge` or `squash`. Whether `merge` adds a merge commit or
fast-forwards is a project setting. `commitTitle` and `commitMessage` replace the default text.

A refused merge throws `NOT_MERGEABLE`, and an out-of-date `sha` `CONFLICT`.

## Webhook registration

| Method          | Arguments                    | Returns                     |
| --------------- | ---------------------------- | --------------------------- |
| `createWebhook` | `repo, url, secret, events?` | `Webhook`                   |
| `listWebhooks`  | `repo`, paging               | `{ webhooks, nextCursor? }` |
| `deleteWebhook` | `repo, webhookId`            | `void`                      |

A `secret` starting with `whsec_` is registered as a signing token (GitLab 19.0 and
later), any other as a plain secret token. `events` holds GitLab's `<event>_events`
fields without the suffix and defaults to `['issues']`. That leaves out
confidential issues; add `confidential_issues` for those.

No method returns the secret.

## Webhook deliveries

### `verifyWebhook({ rawBody, headers, secret, toleranceSeconds?, nowMs? })`

Resolves to `true` or `false`; nothing is sent. With a `whsec_` signing token: HMAC-SHA256 over the delivery id, time and raw body,
against `webhook-signature`. `toleranceSeconds` (default 300) is the accepted age,
and `nowMs` replaces the clock in tests. With any other secret: a comparison with
`X-Gitlab-Token`.

Pass the raw body (`string` or `Uint8Array`), never a re-serialized one. `headers` is
a Fetch `Headers` or a plain object such as Node's `req.headers`. A blank or malformed secret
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

[← Back to GitLab](../README.md)
