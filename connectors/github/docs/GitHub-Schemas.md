# GitHub Schemas

Public Guardian schemas and types, exported from `@tundraconnect/github/schemas`.

```ts
import {
  CreateIssueRequestSchemaObject,
  type Issue,
  type IssueWebhookEvent,
} from '@tundraconnect/github/schemas';
```

## Results

`Issue`, `Comment`, `Label`, `Repository`, `PullRequest`, `Webhook`, `ConnectionInfo` and
`IssueWebhookEvent` are plain types: the shapes the client returns. All but the
pull requests are the same in the `gitlab` and `gitea` connects.

| `Issue` field            | Type                  | Description                                 |
| ------------------------ | --------------------- | ------------------------------------------- |
| `externalId`             | `string`              | The vendor's global id.                     |
| `repo`                   | `string`              | Repository path.                            |
| `issueNumber`            | `number`              | Number inside the repository.               |
| `title`                  | `string`              |                                             |
| `body`                   | `string \| null`      |                                             |
| `state`                  | `'open' \| 'closed'`  |                                             |
| `labels`                 | `string[]`            | Label names.                                |
| `url`                    | `string`              | Web page.                                   |
| `author`                 | `string \| null`      |                                             |
| `assignees`              | `string[]`            |                                             |
| `isPullRequest`          | `boolean`             | `true` when the number is a pull request's. |
| `createdAt`, `updatedAt` | `string`              |                                             |
| `closedAt`               | `string \| null`      |                                             |
| `raw`                    | `IssueResourceSchema` | The vendor's object.                        |

## Guardian schemas

Each `XSchemaObject` validates the type `XSchema`.

| Export                                  | Used for                                                      |
| --------------------------------------- | ------------------------------------------------------------- |
| `IssueLabelSchemaObject`                | A label as an issue carries it.                               |
| `IssueResourceSchemaObject`             | GitHub's own object, as sent.                                 |
| `IssueRefSchemaObject`                  | Arguments naming one record.                                  |
| `CreateIssueRequestSchemaObject`        | Arguments of `createIssue`.                                   |
| `UpdateIssueRequestSchemaObject`        | Arguments of `updateIssue`.                                   |
| `ListIssuesRequestSchemaObject`         | Arguments of `listIssues`.                                    |
| `AddIssueLabelsRequestSchemaObject`     | Arguments of `addIssueLabels`.                                |
| `RemoveIssueLabelRequestSchemaObject`   | Arguments of `removeIssueLabel`.                              |
| `CommentResourceSchemaObject`           | GitHub's own object, as sent.                                 |
| `CreateIssueCommentRequestSchemaObject` | Arguments of `createIssueComment`.                            |
| `ListIssueCommentsRequestSchemaObject`  | Arguments of `listIssueComments`.                             |
| `CommentRefSchemaObject`                | Arguments naming one record.                                  |
| `UpdateIssueCommentRequestSchemaObject` | Arguments of `updateIssueComment`.                            |
| `LabelResourceSchemaObject`             | GitHub's own object, as sent.                                 |
| `CreateLabelRequestSchemaObject`        | Arguments of `createLabel`.                                   |
| `RepositoryResourceSchemaObject`        | GitHub's own object, as sent.                                 |
| `InstallationRepositoriesSchemaObject`  | The answer to an installation token listing its repositories. |
| `ListRepositoriesRequestSchemaObject`   | Arguments of `listRepositories`.                              |
| `PullRequestResourceSchemaObject`       | GitHub's own object, as sent.                                 |
| `PullRequestRefSchemaObject`            | Arguments naming one record.                                  |
| `ListPullRequestsRequestSchemaObject`   | Arguments of `listPullRequests`.                              |
| `CreatePullRequestRequestSchemaObject`  | Arguments of `createPullRequest`.                             |
| `MergePullRequestRequestSchemaObject`   | Arguments of `mergePullRequest`.                              |
| `MergeResultResourceSchemaObject`       | GitHub's own object, as sent.                                 |
| `WebhookResourceSchemaObject`           | GitHub's own object, as sent.                                 |
| `CreateWebhookRequestSchemaObject`      | Arguments of `createWebhook`.                                 |
| `WebhookRefSchemaObject`                | Arguments naming one record.                                  |
| `IssuesPayloadSchemaObject`             | The parts of an issue delivery `parseWebhook` reads.          |
| `RepoSchemaObject`                      | A `repo` argument.                                            |
| `NumberSchemaObject`                    | An issue, comment or page number.                             |
| `LabelNamesSchemaObject`                | A list of label names.                                        |
| `UserSchemaObject`                      | A user, as the vendor sends one.                              |
| `RepoRequestSchemaObject`               | Arguments of `getRepository`.                                 |
| `RepoPageRequestSchemaObject`           | Arguments of `listLabels` and `listWebhooks`.                 |
| `ErrorSchemaObject`                     | The vendor's error body.                                      |

Schemas for the vendor's objects check only the fields this connect reads, and keep
all others, so a field added by GitHub neither fails nor gets lost.

---

[← Back to GitHub](../README.md)
