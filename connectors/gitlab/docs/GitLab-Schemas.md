# GitLab Schemas

Public Guardian schemas and types, exported from `@tundraconnect/gitlab/schemas`.

```ts
import {
  CreateIssueRequestSchemaObject,
  type Issue,
  type IssueWebhookEvent,
} from '@tundraconnect/gitlab/schemas';
```

## Results

`Issue`, `Comment`, `Label`, `Repository`, `MergeRequest`, `Webhook`, `ConnectionInfo` and
`IssueWebhookEvent` are plain types: the shapes the client returns. All but the
merge requests are the same in the `github` and `gitea` connects.

| `Issue` field            | Type                  | Description                   |
| ------------------------ | --------------------- | ----------------------------- |
| `externalId`             | `string`              | The vendor's global id.       |
| `repo`                   | `string`              | Repository path.              |
| `issueNumber`            | `number`              | Number inside the repository. |
| `title`                  | `string`              |                               |
| `body`                   | `string \| null`      |                               |
| `state`                  | `'open' \| 'closed'`  |                               |
| `labels`                 | `string[]`            | Label names.                  |
| `url`                    | `string`              | Web page.                     |
| `author`                 | `string \| null`      |                               |
| `assignees`              | `string[]`            |                               |
| `isPullRequest`          | `boolean`             | Always `false` on GitLab.     |
| `createdAt`, `updatedAt` | `string`              |                               |
| `closedAt`               | `string \| null`      |                               |
| `raw`                    | `IssueResourceSchema` | The vendor's object.          |

## Guardian schemas

Each `XSchemaObject` validates the type `XSchema`.

| Export                                         | Used for                                             |
| ---------------------------------------------- | ---------------------------------------------------- |
| `IssueResourceSchemaObject`                    | GitLab's own object, as sent.                        |
| `MilestoneSchemaObject`                        | The parts of a milestone the client reads.           |
| `IssueRefSchemaObject`                         | Arguments naming one record.                         |
| `CreateIssueRequestSchemaObject`               | Arguments of `createIssue`.                          |
| `UpdateIssueRequestSchemaObject`               | Arguments of `updateIssue`.                          |
| `ListIssuesRequestSchemaObject`                | Arguments of `listIssues`.                           |
| `AddIssueLabelsRequestSchemaObject`            | Arguments of `addIssueLabels`.                       |
| `RemoveIssueLabelRequestSchemaObject`          | Arguments of `removeIssueLabel`.                     |
| `CommentResourceSchemaObject`                  | GitLab's own object, as sent.                        |
| `CreateIssueCommentRequestSchemaObject`        | Arguments of `createIssueComment`.                   |
| `ListIssueCommentsRequestSchemaObject`         | Arguments of `listIssueComments`.                    |
| `CommentRefSchemaObject`                       | Arguments naming one record.                         |
| `UpdateIssueCommentRequestSchemaObject`        | Arguments of `updateIssueComment`.                   |
| `CreateMergeRequestCommentRequestSchemaObject` | Arguments of `createMergeRequestComment`.            |
| `LabelResourceSchemaObject`                    | GitLab's own object, as sent.                        |
| `CreateLabelRequestSchemaObject`               | Arguments of `createLabel`.                          |
| `RepositoryResourceSchemaObject`               | GitLab's own object, as sent.                        |
| `ListRepositoriesRequestSchemaObject`          | Arguments of `listRepositories`.                     |
| `MergeRequestResourceSchemaObject`             | GitLab's own object, as sent.                        |
| `MergeRequestRefSchemaObject`                  | Arguments naming one record.                         |
| `ListMergeRequestsRequestSchemaObject`         | Arguments of `listMergeRequests`.                    |
| `CreateMergeRequestRequestSchemaObject`        | Arguments of `createMergeRequest`.                   |
| `MergeMergeRequestRequestSchemaObject`         | Arguments of `mergeMergeRequest`.                    |
| `WebhookResourceSchemaObject`                  | GitLab's own object, as sent.                        |
| `CreateWebhookRequestSchemaObject`             | Arguments of `createWebhook`.                        |
| `WebhookRefSchemaObject`                       | Arguments naming one record.                         |
| `IssuesPayloadSchemaObject`                    | The parts of an issue delivery `parseWebhook` reads. |
| `RepoSchemaObject`                             | A `repo` argument.                                   |
| `NumberSchemaObject`                           | An issue, comment or page number.                    |
| `LabelNameSchemaObject`                        | A label name.                                        |
| `LabelNamesSchemaObject`                       | A list of label names.                               |
| `UserSchemaObject`                             | A user, as the vendor sends one.                     |
| `RepoRequestSchemaObject`                      | Arguments of `getRepository`.                        |
| `RepoPageRequestSchemaObject`                  | Arguments of `listLabels` and `listWebhooks`.        |
| `ErrorSchemaObject`                            | The vendor's error body.                             |

Schemas for the vendor's objects check only the fields this connect reads, and keep
all others, so a field added by GitLab neither fails nor gets lost.

---

[← Back to GitLab](../README.md)
